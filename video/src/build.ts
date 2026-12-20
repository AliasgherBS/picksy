/**
 * The film, composed with ffmpeg.
 *
 * Remotion was the plan and is still the better tool for this; it was
 * dropped for the deadline, because it wants its own Chrome download, a
 * bundle step and a frame-by-frame render, and ffmpeg can do a push-in and
 * an overlay in seconds (DECISIONS.md D60).
 *
 * Each beat is one segment: the still scaled onto the product's own field,
 * pushed slowly toward the part being talked about, with the subtitle band
 * composited over the foot. Every segment's length is the measured length
 * of its own narration clip plus a breath, so the words and the motion are
 * locked together. Then one concat, one audio mix, one encode.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { BEATS } from './beats.ts';

const W = 1920, H = 1080, FPS = 30;
const BAND = 260;           // the subtitle band's height
const GAP = 0.45;           // breath between beats
const HEAD = 0.8, TAIL = 1.4;
const FIELD = '0xF4E6E1';   // the product's own page colour

const OUT = join(process.cwd(), 'out');
const SEG = join(OUT, 'seg');
mkdirSync(SEG, { recursive: true });

const timing: { seconds: number }[] = JSON.parse(
  readFileSync(join(process.cwd(), 'audio', 'timing.json'), 'utf8'),
);

/** One beat lost its own capture; it borrows the neighbouring real screen. */
const SUBSTITUTE: Record<string, string> = { 'vote-reason': 'vote-region' };

const ff = (args: string[]) =>
  execFileSync('ffmpeg', ['-hide_banner', '-loglevel', 'error', '-y', ...args], {
    stdio: ['ignore', 'pipe', 'pipe'],
  });

const segments: string[] = [];

for (const [i, beat] of BEATS.entries()) {
  const n = String(i + 1).padStart(2, '0');
  let shot = join('shots', `${beat.shot}.png`);
  if (!existsSync(shot) && SUBSTITUTE[beat.shot]) {
    shot = join('shots', `${SUBSTITUTE[beat.shot]}.png`);
  }
  if (!existsSync(shot)) {
    console.log(`  skip ${n}: no shot for ${beat.shot}`);
    continue;
  }
  const band = join('shots', 'bands', `band-${n}.png`);
  let dur = timing[i].seconds + GAP;
  if (i === 0) dur += HEAD;
  if (i === BEATS.length - 1) dur += TAIL;
  const frames = Math.round(dur * FPS);

  // Push in toward the middle of the beat's focus region.
  const [fx, fy, fw, fh] = beat.focus;
  const cx = (fx + fw / 2).toFixed(3);
  const cy = (fy + fh / 2).toFixed(3);
  const zoom = `min(1.0+0.00085*on,1.22)`;

  const stage = H - BAND;   // the still lives above the band
  const filter = [
    // Fit the screenshot onto the field, leaving the band's strip clear.
    `[0:v]scale=${W - 220}:${stage - 90}:force_original_aspect_ratio=decrease,`,
    `pad=${W}:${H}:(ow-iw)/2:${Math.round((stage - 90) / 2)}+45-ih/2+0:${FIELD},`,
    `scale=${W * 2}:${H * 2},`,
    `zoompan=z='${zoom}':x='iw*${cx}-(iw/zoom/2)':y='ih*${cy}-(ih/zoom/2)':`,
    `d=${frames}:s=${W}x${H}:fps=${FPS}[v];`,
    `[v][1:v]overlay=0:${H - BAND}:format=auto,format=yuv420p[out]`,
  ].join('');

  const file = join(SEG, `${n}.mp4`);
  ff([
    '-loop', '1', '-i', shot,
    '-loop', '1', '-i', band,
    '-filter_complex', filter, '-map', '[out]',
    '-t', dur.toFixed(3), '-r', String(FPS),
    '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '18', file,
  ]);
  segments.push(file);
  console.log(`  seg ${n}  ${dur.toFixed(2)}s  ${beat.shot}`);
}

// --- audio: the clips in order, with the same gaps the video uses --------
// Every part is re-encoded to one format first. The concat demuxer takes its
// parameters from the first file and silently drops what does not match, and
// the TTS clips do not all come back identical — that cost two thirds of the
// narration before this step existed.
const AFMT = ['-ar', '48000', '-ac', '2', '-c:a', 'pcm_s16le'];

const silence = (secs: number, file: string) =>
  ff(['-f', 'lavfi', '-i', 'anullsrc=r=48000:cl=stereo',
      '-t', secs.toFixed(3), ...AFMT, file]);

const parts: string[] = [];
const head = join(SEG, 'a-head.wav');
silence(HEAD, head);
parts.push(head);
for (let i = 0; i < timing.length; i += 1) {
  const n = String(i + 1).padStart(2, '0');
  const flat = join(SEG, `a-${n}.wav`);
  ff(['-i', join('audio', `beat-${n}.wav`), ...AFMT, flat]);
  parts.push(flat);
  const gap = join(SEG, `a-gap-${n}.wav`);
  silence(i === timing.length - 1 ? GAP + TAIL : GAP, gap);
  parts.push(gap);
}
writeFileSync(
  join(SEG, 'audio.txt'),
  parts.map((p) => `file '${resolve(p).replace(/\\/g, '/')}'`).join('\n'),
  'utf8',
);
ff(['-f', 'concat', '-safe', '0', '-i', join(SEG, 'audio.txt'),
    '-af', 'loudnorm=I=-16:TP=-1.5:LRA=11', ...AFMT, join(SEG, 'voice.wav')]);
const voiceLen = execFileSync('ffprobe', ['-v', 'error', '-show_entries',
  'format=duration', '-of', 'default=nw=1:nk=1', join(SEG, 'voice.wav')])
  .toString().trim();
console.log(`  voice ${Number(voiceLen).toFixed(2)}s`);

// --- one film ------------------------------------------------------------
writeFileSync(
  join(SEG, 'video.txt'),
  segments.map((p) => `file '${resolve(p).replace(/\\/g, '/')}'`).join('\n'),
  'utf8',
);
const film = join(OUT, 'picksy-demo.mp4');
ff(['-f', 'concat', '-safe', '0', '-i', join(SEG, 'video.txt'),
    '-i', join(SEG, 'voice.wav'),
    '-map', '0:v', '-map', '1:a', '-shortest',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20',
    '-pix_fmt', 'yuv420p', '-r', String(FPS),
    '-c:a', 'aac', '-b:a', '192k', '-ar', '48000', '-ac', '2',
    '-movflags', '+faststart', film]);

const probe = execFileSync('ffprobe', ['-v', 'error', '-show_entries',
  'format=duration,size:stream=codec_name,width,height,r_frame_rate,sample_rate,channels',
  '-of', 'default=noprint_wrappers=1', film]).toString();
console.log(`\n${film}\n${probe}`);
