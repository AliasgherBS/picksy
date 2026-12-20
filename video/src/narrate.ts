/**
 * The voiceover: one clip per beat, not one long file.
 *
 * Per-beat clips are the point. Each scene's length is then the real,
 * measured length of its own audio rather than a guess, so the motion and
 * the words cannot drift apart over a minute of film.
 *
 * Run with `npm run voice`. Writes audio/beat-NN.wav and audio/timing.json.
 */
import { mkdirSync, writeFileSync, existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { BEATS } from './beats.ts';

const AUDIO = join(process.cwd(), 'audio');
mkdirSync(AUDIO, { recursive: true });

/** The app's own .env.local is the one place the key lives. */
function apiKey(): string {
  if (process.env.OPENAI_API_KEY) return process.env.OPENAI_API_KEY;
  const env = readFileSync(join(process.cwd(), '..', '.env.local'), 'utf8');
  const hit = env.match(/^OPENAI_API_KEY=(.+)$/m);
  if (!hit) throw new Error('no OPENAI_API_KEY in environment or ../.env.local');
  return hit[1].trim().replace(/^["']|["']$/g, '');
}

const MODEL = 'gpt-4o-mini-tts';
const FALLBACK = 'tts-1-hd';
const VOICE = 'nova';
const INSTRUCTIONS = [
  'Warm, confident product demo read. Friendly and human, never breathless',
  'and never salesy. Slightly measured pace with a clear beat between',
  'sentences, as if showing a friend something you are quietly proud of.',
  'Land the last few words of each line rather than rushing off them.',
].join(' ');

async function speak(text: string, key: string): Promise<Buffer> {
  for (const [model, extra] of [
    [MODEL, { instructions: INSTRUCTIONS }],
    [FALLBACK, {}],
  ] as const) {
    const res = await fetch('https://api.openai.com/v1/audio/speech', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${key}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        model,
        voice: VOICE,
        input: text,
        response_format: 'wav',
        ...extra,
      }),
    });
    if (res.ok) {
      if (model === FALLBACK) console.log('  (fell back to tts-1-hd)');
      return Buffer.from(await res.arrayBuffer());
    }
    console.log(`  ${model} said ${res.status}: ${(await res.text()).slice(0, 160)}`);
  }
  throw new Error('both TTS models refused');
}

function seconds(file: string): number {
  const out = execFileSync('ffprobe', [
    '-v', 'error', '-show_entries', 'format=duration',
    '-of', 'default=noprint_wrappers=1:nokey=1', file,
  ]).toString().trim();
  return Number(out);
}

const key = apiKey();
const timing: { shot: string; file: string; seconds: number }[] = [];

for (const [index, beat] of BEATS.entries()) {
  const name = `beat-${String(index + 1).padStart(2, '0')}`;
  const file = join(AUDIO, `${name}.wav`);
  if (!existsSync(file)) {
    console.log(`${name}  ${beat.say.slice(0, 54)}...`);
    writeFileSync(file, await speak(beat.say, key));
  }
  const dur = seconds(file);
  timing.push({ shot: beat.shot, file: `${name}.wav`, seconds: dur });
  console.log(`  ${name}  ${dur.toFixed(2)}s`);
}

const total = timing.reduce((sum, t) => sum + t.seconds, 0);
writeFileSync(join(AUDIO, 'timing.json'), JSON.stringify(timing, null, 2), 'utf8');
console.log(`\n${timing.length} clips, ${total.toFixed(1)}s of speech`);
