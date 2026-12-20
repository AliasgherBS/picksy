/**
 * `npm run ai:check` — ask every rung of the provider ladder one cheap
 * question and report which of them answered on its own.
 *
 * It exists because the ladder is only worth having if each rung works by
 * itself: a provider that quietly fails is otherwise invisible, covered for
 * by the rung below it. Run it after changing a key or a model id.
 *
 * Each rung is checked in a child process with the other providers' keys
 * removed from the environment, because `lib/env.ts` reads the environment
 * once, at import, and a ladder cannot be rearranged after that.
 */
import { spawnSync } from 'node:child_process';
import { callStage } from '../lib/model.ts';
import { env, type AiProvider } from '../lib/env.ts';
import { ogImageSrc } from '../lib/og.ts';

const KEY_VAR: Record<AiProvider, string> = {
  gemini: 'GEMINI_API_KEY',
  openrouter: 'OPENROUTER_API_KEY',
  openai: 'OPENAI_API_KEY',
};

const only = process.argv[2];

async function askOnce(): Promise<void> {
  const url = (await ogImageSrc('/demo/armchair-rust.svg')) ?? '';
  const started = Date.now();
  const result = await callStage('describe', { url });
  const ms = Date.now() - started;
  console.log(
    JSON.stringify({
      ms,
      ...(result.ok
        ? { source: result.source, data: result.data }
        : { reason: result.reason }),
    }),
  );
}

if (only) {
  await askOnce();
} else if (env.aiLadder.length === 0) {
  console.log('No AI keys are set, so every stage uses fixtures.');
} else {
  console.log(`ladder: ${env.aiLadder.join(' > ')}\n`);
  for (const which of env.aiLadder) {
    const childEnv = { ...process.env };
    for (const other of env.aiLadder) {
      if (other !== which) delete childEnv[KEY_VAR[other]];
    }
    const run = spawnSync(
      process.execPath,
      ['--experimental-strip-types', 'scripts/ai-check.ts', which],
      { env: childEnv, encoding: 'utf8' },
    );
    const line = (run.stdout || '').trim().split('\n').pop() ?? '';
    let report = line;
    let answered = false;
    try {
      const parsed = JSON.parse(line) as {
        ms: number;
        source?: string;
        data?: unknown;
        reason?: string;
      };
      answered = parsed.source === which;
      report =
        `${String(parsed.ms).padStart(6)} ms  ` +
        (parsed.data ? JSON.stringify(parsed.data) : `(${parsed.reason})`);
    } catch {
      report = '(no answer)';
    }
    console.log(`${answered ? 'yes' : 'NO '}  ${which.padEnd(11)} ${report}`);
  }
}
