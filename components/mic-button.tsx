'use client';

/**
 * Hold to talk (§7.1 P4, §10.5). Browser only.
 *
 * The shortcut, never the only door. If the browser cannot record, or the
 * person says no to the microphone, this component replaces itself with a
 * textarea carrying the same placeholder, and the caller gets the typed text
 * through exactly the same callback. There is no dead end and no dialog.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Mic, MicOff, Sparkle, Spinner } from './icons';
import { t } from '@/lib/language.ts';
import type { Locale } from '@/lib/language.ts';
import {
  MicrophoneDenied,
  recordingSupported,
  startRecording,
} from '@/lib/client/recorder.ts';
import { COUNTDOWN_FROM_MS, MAX_RECORDING_MS } from '@/lib/limits.ts';
import type { RecorderHandle } from '@/lib/client/recorder.ts';

const BARS = 14;

export function MicButton({
  locale = 'en',
  busy,
  onText,
  onError,
}: {
  locale?: Locale;
  /** The caller is running Structure on the text. */
  busy?: boolean;
  onText: (text: string) => void;
  onError?: (message: string) => void;
}) {
  const [supported, setSupported] = useState<boolean | null>(null);
  const [recording, setRecording] = useState(false);
  const [working, setWorking] = useState(false);
  const [levels, setLevels] = useState<number[]>(() => new Array(BARS).fill(0.08));
  const [elapsed, setElapsed] = useState(0);
  const [typed, setTyped] = useState('');
  const handle = useRef<RecorderHandle | null>(null);

  // §10.5: capability check at mount, never a user-agent sniff. It has to be
  // an effect: the server cannot know what this browser can record.
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setSupported(recordingSupported());
  }, []);

  useEffect(() => {
    return () => handle.current?.cancel();
  }, []);

  const send = useCallback(
    async (blob: Blob, mimeType: string) => {
      setWorking(true);
      try {
        const body = new FormData();
        body.append('audio', blob, 'speech');
        body.append('mimeType', mimeType);
        const response = await fetch('/api/transcribe', { method: 'POST', body });
        if (!response.ok) {
          const problem = await response.json().catch(() => null);
          onError?.(problem?.error?.message ?? t('err.generic', locale));
          return;
        }
        const { text } = (await response.json()) as { text: string };
        if (text.trim()) onText(text.trim());
        else onError?.(t('err.generic', locale));
      } catch {
        onError?.(t('err.generic', locale));
      } finally {
        setWorking(false);
      }
    },
    [locale, onError, onText],
  );

  const begin = useCallback(async () => {
    if (recording || working) return;
    try {
      setElapsed(0);
      handle.current = await startRecording({
        onLevel: (level) =>
          setLevels((current) => [...current.slice(1), Math.max(0.08, level)]),
        onElapsed: setElapsed,
        onAutoStop: () => {
          // The 60 s cap closes the recording for the person, quietly.
        },
      });
      setRecording(true);
    } catch (error) {
      if (error instanceof MicrophoneDenied) setSupported(false);
      else onError?.(t('err.generic', locale));
    }
  }, [locale, onError, recording, working]);

  const end = useCallback(async () => {
    if (!handle.current) return;
    const current = handle.current;
    handle.current = null;
    setRecording(false);
    const result = await current.stop();
    setLevels(new Array(BARS).fill(0.08));
    // A stab at the button rather than a hold: nothing to transcribe.
    if (!result || result.ms < 400) return;
    await send(result.blob, result.mimeType);
  }, [send]);

  // Hold to talk, let go to send. A pointer leaving the button still ends it,
  // because a thumb slides.
  useEffect(() => {
    if (!recording) return;
    const stop = () => void end();
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    return () => {
      window.removeEventListener('pointerup', stop);
      window.removeEventListener('pointercancel', stop);
    };
  }, [recording, end]);

  if (supported === false) {
    return (
      <div className="mic-fallback stack">
        <label className="field-label" htmlFor="picksy-spoken">
          <MicOff size={16} /> {t('compose.mic.idle', locale)}
        </label>
        <textarea
          id="picksy-spoken"
          className="textarea"
          placeholder={t('compose.mic.fallback', locale)}
          value={typed}
          maxLength={400}
          onChange={(event) => setTyped(event.target.value)}
        />
        <button
          type="button"
          className="btn"
          disabled={!typed.trim() || busy}
          onClick={() => onText(typed.trim())}
        >
          {busy ? <Spinner size={18} /> : <Sparkle size={18} />} Use this
        </button>
      </div>
    );
  }

  const left = Math.max(0, Math.ceil((MAX_RECORDING_MS - elapsed) / 1000));
  const counting = elapsed >= COUNTDOWN_FROM_MS;

  return (
    <div className="mic">
      <button
        type="button"
        className={recording ? 'mic-hold mic-hold-on' : 'mic-hold'}
        disabled={working || busy || supported === null}
        onPointerDown={(event) => {
          event.preventDefault();
          void begin();
        }}
        aria-pressed={recording}
      >
        {working ? <Spinner size={22} /> : <Mic size={22} />}
        <span>
          {working
            ? t('compose.mic.recording', locale)
            : recording
              ? t('compose.mic.recording', locale)
              : t('compose.mic.idle', locale)}
        </span>
      </button>

      {recording ? (
        <div className="wave" aria-hidden="true">
          {levels.map((level, index) => (
            <span key={index} style={{ height: `${8 + level * 32}px` }} />
          ))}
        </div>
      ) : null}

      {counting ? (
        <p className="small nums" role="status">
          {left}s
        </p>
      ) : null}
    </div>
  );
}
