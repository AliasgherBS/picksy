'use client';

/**
 * MediaRecorder wrapper and capability check (§10.5). Browser only.
 *
 * §10.5 is firm: a denied microphone, an unsupported mime type and the iOS
 * quirks must all land in the same place — the typed fallback — and support
 * is decided by a capability check at mount, never a user-agent sniff.
 */

export {
  COUNTDOWN_FROM_MS,
  MAX_AUDIO_BYTES,
  MAX_RECORDING_MS,
} from '../limits.ts';

/** In preference order; the first the browser admits to is used. */
import { MAX_RECORDING_MS } from '../limits.ts';

const MIME_TYPES = [
  'audio/webm;codecs=opus',
  'audio/webm',
  'audio/mp4',
  'audio/ogg;codecs=opus',
];

export function pickMimeType(): string | null {
  if (typeof MediaRecorder === 'undefined') return null;
  const supports = (MediaRecorder as { isTypeSupported?: (type: string) => boolean })
    .isTypeSupported;
  // A build with no isTypeSupported records happily with no explicit type.
  if (typeof supports !== 'function') return '';
  for (const type of MIME_TYPES) {
    if (supports.call(MediaRecorder, type)) return type;
  }
  return null;
}

/** A capability check, not a user-agent sniff. */
export function recordingSupported(): boolean {
  if (typeof window === 'undefined') return false;
  if (typeof MediaRecorder === 'undefined') return false;
  if (!navigator.mediaDevices?.getUserMedia) return false;
  return pickMimeType() !== null;
}

export type Recording = {
  blob: Blob;
  mimeType: string;
  ms: number;
};

export type RecorderHandle = {
  /** Stop and hand back the audio. Null if nothing usable was captured. */
  stop: () => Promise<Recording | null>;
  /** Throw the audio away and release the microphone. */
  cancel: () => void;
};

export class MicrophoneDenied extends Error {
  constructor() {
    super('Microphone not available');
    this.name = 'MicrophoneDenied';
  }
}

/**
 * Begin recording. `onLevel` receives 0..1 roughly 20 times a second, which
 * is what the waveform draws; `onElapsed` receives milliseconds.
 */
export async function startRecording({
  onLevel,
  onElapsed,
  onAutoStop,
}: {
  onLevel?: (level: number) => void;
  onElapsed?: (ms: number) => void;
  onAutoStop?: () => void;
} = {}): Promise<RecorderHandle> {
  let stream: MediaStream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: true });
  } catch {
    throw new MicrophoneDenied();
  }

  const mimeType = pickMimeType();
  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
  } catch {
    stream.getTracks().forEach((track) => track.stop());
    throw new MicrophoneDenied();
  }

  const chunks: Blob[] = [];
  recorder.ondataavailable = (event) => {
    if (event.data.size > 0) chunks.push(event.data);
  };

  const startedAt = Date.now();
  let closed = false;

  /* --- the waveform and the clock --- */
  let audioContext: AudioContext | null = null;
  let analyser: AnalyserNode | null = null;
  let frame = 0;
  try {
    audioContext = new AudioContext();
    analyser = audioContext.createAnalyser();
    analyser.fftSize = 256;
    audioContext.createMediaStreamSource(stream).connect(analyser);
  } catch {
    // No analyser is survivable: the button still records, just without bars.
    analyser = null;
  }

  const samples = analyser ? new Uint8Array(analyser.frequencyBinCount) : null;
  const tick = () => {
    if (closed) return;
    if (analyser && samples) {
      analyser.getByteTimeDomainData(samples as Uint8Array<ArrayBuffer>);
      let peak = 0;
      for (const sample of samples) peak = Math.max(peak, Math.abs(sample - 128) / 128);
      onLevel?.(Math.min(1, peak * 1.6));
    }
    onElapsed?.(Date.now() - startedAt);
    frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);

  const release = () => {
    closed = true;
    cancelAnimationFrame(frame);
    stream.getTracks().forEach((track) => track.stop());
    void audioContext?.close().catch(() => undefined);
  };

  const finished = new Promise<Recording | null>((resolve) => {
    recorder.onstop = () => {
      const ms = Date.now() - startedAt;
      release();
      if (chunks.length === 0) {
        resolve(null);
        return;
      }
      const type = recorder.mimeType || mimeType || 'audio/webm';
      resolve({ blob: new Blob(chunks, { type }), mimeType: type, ms });
    };
  });

  recorder.start(250);

  const autoStop = window.setTimeout(() => {
    if (recorder.state === 'recording') {
      onAutoStop?.();
      recorder.stop();
    }
  }, MAX_RECORDING_MS);

  return {
    async stop() {
      window.clearTimeout(autoStop);
      if (recorder.state === 'recording') recorder.stop();
      else release();
      return finished;
    },
    cancel() {
      window.clearTimeout(autoStop);
      recorder.onstop = null;
      if (recorder.state === 'recording') recorder.stop();
      release();
    },
  };
}
