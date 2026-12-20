/**
 * `callStage()` — the only path in Picksy to an AI provider (§10.1, §12.1).
 * Server-only. No route calls a provider directly.
 *
 * Everything the plan asks of this file is here in one place: a zod schema per
 * stage, the `MAX_OUT` caps, the per-IP daily quota, the `detail: 'low'`
 * image rule, and the `PICKSY_FIXTURES=1` short circuit. One consequence
 * matters more than the rest: **this function never throws and never returns
 * half an answer.** Every caller gets either schema-valid data or a reason to
 * fall back to the manual path (§10.3).
 */
import { createGoogleGenerativeAI } from '@ai-sdk/google';
import { createOpenAI } from '@ai-sdk/openai';
import { Output, generateText, transcribe } from 'ai';
import { modelImage } from './ai-input.ts';
import { env } from './env.ts';
import type { AiProvider } from './env.ts';
import { spendAiCall, spendPaidCall } from './ratelimit.ts';
import {
  DESCRIBE_PROMPT,
  REGIONS_PROMPT,
  structurePrompt,
} from './prompts.ts';
import {
  describeSchema,
  insideTheFrame,
  regionsSchema,
  structureSchema,
} from './schemas.ts';
import type {
  DescribeOutput,
  RegionsOutput,
  StructureOutput,
} from './schemas.ts';
import {
  fixtureDescribe,
  fixtureRegions,
  fixtureStructure,
  fixtureTranscript,
} from './fixtures.ts';

/**
 * One row per provider on the ladder (§10.2, DECISIONS.md D32). `careful` does
 * the spatial work — finding the things inside a photograph — and `fast` does
 * the rest. `transcribe` is null where the provider has no audio endpoint.
 *
 * The paid row is deliberately not the plan's `gpt-6.1-terra` / `gpt-6-luna`:
 * it is only ever reached when both free rungs have failed, and when it is
 * reached it should cost as little as possible (DECISIONS.md D33).
 */
export const MODELS: Record<
  AiProvider,
  {
    fast: readonly string[];
    careful: readonly string[];
    transcribe: string | null;
  }
> = {
  gemini: {
    fast: ['gemini-flash-lite-latest'],
    careful: ['gemini-flash-latest'],
    transcribe: 'gemini-3.5-transcribe',
  },
  openrouter: {
    // More than one, because a free model is a shared pool: on any given
    // afternoon one of these is rate-limited upstream or has its safety
    // screener down, and the next one answers.
    fast: [
      'nvidia/nemotron-3.5-super-vl:free',
      'google/gemma-4-31b-it:free',
      'google/gemma-4-26b-a4b-it:free',
    ],
    careful: [
      'nvidia/nemotron-3.5-super-vl:free',
      'google/gemma-4-31b-it:free',
    ],
    transcribe: null,
  },
  openai: {
    fast: ['gpt-4o-mini'],
    careful: ['gpt-4o-mini'],
    transcribe: 'gpt-4o-mini-transcribe',
  },
};

/** §10.3, as one constant object. */
export const MAX_OUT = {
  structure: 400,
  describe: 120,
  regions: 300,
} as const;

export type Stage = keyof typeof MAX_OUT;

export type StageInput = {
  structure: { transcript: string; optionCount: number; images: string[] };
  describe: { url: string };
  regions: { url: string };
};

export type StageOutput = {
  structure: StructureOutput;
  describe: DescribeOutput;
  regions: RegionsOutput;
};

export type StageResult<S extends Stage> =
  | { ok: true; data: StageOutput[S]; source: AiProvider | 'fixtures' }
  /** Over the daily quota: degrade to manual entry, never an error (§10.3). */
  | { ok: false; reason: 'quota' }
  /** The model answered with something the schema refuses (§10.4 rule 1). */
  | { ok: false; reason: 'schema' }
  /** The provider is down, slow or over budget. */
  | { ok: false; reason: 'provider' };

const STAGE_SLOT: Record<Stage, 'fast' | 'careful'> = {
  structure: 'fast',
  describe: 'fast',
  regions: 'careful',
};

/** Every model id this rung may try for this stage, in order. */
function modelIds(which: AiProvider, stage: Stage): readonly string[] {
  return MODELS[which][STAGE_SLOT[stage]];
}

function languageModel(which: AiProvider, id: string) {
  if (which === 'gemini') {
    return createGoogleGenerativeAI({ apiKey: env.geminiApiKey })(id);
  }
  if (which === 'openrouter') {
    // OpenRouter speaks the OpenAI chat API, and only that one: `.chat()`
    // keeps the SDK off the Responses endpoint, which OpenRouter has not got.
    return createOpenAI({
      apiKey: env.openrouterApiKey,
      baseURL: 'https://openrouter.ai/api/v1',
    }).chat(id);
  }
  return createOpenAI({ apiKey: env.openaiApiKey })(id);
}

/**
 * The free rungs cost nothing per token, so the §10.3 cap is there to stop a
 * runaway, not to save money; Gemini also spends output tokens on thinking
 * before it writes anything. Paid calls keep the plan's tight cap.
 */
function outputCap(which: AiProvider, stage: Stage) {
  // Paid keeps the plan's tight cap. The free rungs are capped only to stop a
  // runaway, and generously, because both of them reason before they answer
  // and a short budget buys a thoughtful silence instead of a result.
  if (which === 'openai') return MAX_OUT[stage];
  return MAX_OUT[stage] * (which === 'openrouter' ? 24 : 6);
}

/**
 * How long one attempt may take, and how long the whole ladder may take
 * (DECISIONS.md D37). Every route that reaches a model declares
 * `maxDuration = 30`, so the ladder has to finish inside that with room for
 * the response — a rung that hangs must not eat the next rung's turn.
 *
 * OpenRouter is kept on a short leash deliberately: it is on the ladder for
 * cost, not for quality, and a free pool that is having a bad afternoon
 * should cost a few seconds rather than the whole request.
 */
const LADDER_BUDGET_MS = 27_000;
const ATTEMPT_BUDGET_MS: Record<AiProvider, number> = {
  // Finding the items inside a photograph is the slowest thing Picksy asks
  // of a model: measured at 8-13 s on the free tier, so the cap has to be
  // comfortably above that or the good answer gets cut off.
  gemini: 16_000,
  openrouter: 4_000,
  // Measured at 2.4-5.6 s, so this is room to spare rather than a target.
  openai: 11_000,
};
/** At most this many model ids per rung, however many the table lists. */
const ATTEMPTS_PER_RUNG = 2;

/**
 * How long this attempt may run. A free rung is not allowed to spend the
 * paid rung's share: if OpenAI is still to come, everything before it has to
 * finish early enough to leave OpenAI its full turn. Otherwise a free pool
 * having a bad afternoon would starve the one rung that was going to work.
 */
function attemptBudget(
  which: AiProvider,
  later: readonly { which: AiProvider }[],
  ladderEndsAt: number,
): number {
  const paidToCome = later.some((rest) => rest.which === 'openai');
  const until = paidToCome
    ? ladderEndsAt - ATTEMPT_BUDGET_MS.openai
    : ladderEndsAt;
  return Math.min(ATTEMPT_BUDGET_MS[which], until - Date.now());
}

/** Thinking off: these are extraction tasks, and it only eats the cap. */
function providerTuning(which: AiProvider) {
  if (which !== 'gemini') return undefined;
  return { google: { thinkingConfig: { thinkingLevel: 'minimal' as const } } };
}

const IMAGE_TYPES: Record<string, string> = {
  png: 'image/png',
  jpg: 'image/jpeg',
  jpeg: 'image/jpeg',
  webp: 'image/webp',
  gif: 'image/gif',
};

/**
 * The exact type where it can be read off the URL, and the bare top-level
 * segment otherwise — AI SDK 7 accepts `'image'` and works the subtype out
 * from the bytes.
 */
function mediaTypeOf(url: string): string {
  const data = /^data:(image\/[a-z+]+)[;,]/i.exec(url);
  if (data) return data[1]!.toLowerCase();
  const ext = /\.([a-z0-9]+)(?:[?#]|$)/i.exec(url);
  return (ext && IMAGE_TYPES[ext[1]!.toLowerCase()]) ?? 'image';
}

/**
 * §10.3: the model always sees a small image, and always at low detail.
 * A `file` part rather than the `image` part, which AI SDK 7 deprecates.
 */
function imagePart(url: string) {
  return {
    type: 'file' as const,
    mediaType: mediaTypeOf(url),
    data: url,
    providerOptions: { openai: { imageDetail: 'low' } },
  };
}

function fixtureFor<S extends Stage>(
  stage: S,
  input: StageInput[S],
): StageOutput[S] {
  switch (stage) {
    case 'structure': {
      const typed = input as StageInput['structure'];
      return fixtureStructure(typed.optionCount) as StageOutput[S];
    }
    case 'describe': {
      const typed = input as StageInput['describe'];
      return fixtureDescribe(typed.url) as StageOutput[S];
    }
    default:
      return fixtureRegions() as StageOutput[S];
  }
}

async function messagesFor<S extends Stage>(stage: S, input: StageInput[S]) {
  if (stage === 'structure') {
    const typed = input as StageInput['structure'];
    const images = await Promise.all(typed.images.map(modelImage));
    return {
      system: structurePrompt(typed.optionCount),
      content: [
        { type: 'text' as const, text: `Transcript: ${typed.transcript}` },
        ...images.map(imagePart),
      ],
    };
  }
  const typed = input as StageInput['describe'];
  return {
    system: stage === 'describe' ? DESCRIBE_PROMPT : REGIONS_PROMPT,
    content: [imagePart(await modelImage(typed.url))],
  };
}

function schemaFor(stage: Stage) {
  if (stage === 'structure') return structureSchema;
  if (stage === 'describe') return describeSchema;
  return regionsSchema;
}

/**
 * Run one stage. `ip` is only used to count the call against the §11.3 daily
 * quota; it is never stored next to anything the person said.
 */
export async function callStage<S extends Stage>(
  stage: S,
  input: StageInput[S],
  options: { ip: string } = { ip: '127.0.0.1' },
): Promise<StageResult<S>> {
  // Fixtures cost nothing, so they do not spend anyone's quota.
  if (env.aiLadder.length === 0) {
    return { ok: true, data: fixtureFor(stage, input), source: 'fixtures' };
  }

  // One stage is one call against the quota however many rungs it takes:
  // which provider answered is the app's problem, not the caller's.
  const quota = await spendAiCall(options.ip);
  if (!quota.allowed) return { ok: false, reason: 'quota' };

  const { system: instructions, content } = await messagesFor(stage, input);
  const schema = schemaFor(stage);
  let reason: 'schema' | 'provider' = 'provider';

  const attempts = env.aiLadder.flatMap((which) =>
    modelIds(which, stage)
      .slice(0, ATTEMPTS_PER_RUNG)
      .map((id) => ({ which, id })),
  );

  const ladderEndsAt = Date.now() + LADDER_BUDGET_MS;

  for (const [index, { which, id }] of attempts.entries()) {
    const budget = attemptBudget(which, attempts.slice(index + 1), ladderEndsAt);
    // Too little time left to be worth starting. A free rung gives up its
    // turn and the ladder carries on; when nothing is left, `budget` is
    // negative for every remaining attempt and the loop simply runs out.
    if (budget < 1_000) continue;

    // The paid rung answers to a second, app-wide ceiling as well.
    if (which === 'openai' && !(await spendPaidCall())) {
      console.info('picksy paid ceiling reached');
      continue;
    }

    const started = Date.now();
    try {
      // `generateText` with an `output`, not `generateObject`: AI SDK 7
      // deprecates the object functions, and `instructions` replaces `system`.
      const result = await generateText({
        model: languageModel(which, id),
        output: Output.object({ schema }),
        maxOutputTokens: outputCap(which, stage),
        abortSignal: AbortSignal.timeout(budget),
        // The ladder is the retry strategy. The SDK's own default of two
        // retries with backoff would spend a rung's whole slice asleep,
        // asking the same throttled model again, while the rung that would
        // have answered never gets its turn (DECISIONS.md D40).
        maxRetries: 0,
        instructions,
        messages: [{ role: 'user', content }],
        ...(providerTuning(which)
          ? { providerOptions: providerTuning(which) }
          : {}),
      });

      // §10.4 rule 1: never trust the shape, even from a structured call.
      const parsed = schema.safeParse(result.output);
      if (!parsed.success) {
        // A provider that cannot hold the shape is not a dead provider, so
        // the next rung still gets its turn; only the last word is reported.
        reason = 'schema';
        console.info(`picksy stage=${stage} via=${which} off-schema`);
        continue;
      }

      let data = parsed.data as StageOutput[S];
      if (stage === 'regions') {
        const typed = data as RegionsOutput;
        data = { regions: insideTheFrame(typed.regions) } as StageOutput[S];
      }

      // §9.5: stage, provider and timing only. Never the transcript, never a URL.
      console.info(
        `picksy stage=${stage} via=${which} ms=${Date.now() - started}`,
      );
      return { ok: true, data, source: which };
    } catch {
      reason = 'provider';
      console.info(
        `picksy stage=${stage} via=${which} failed ms=${Date.now() - started}`,
      );
    }
  }

  return { ok: false, reason };
}

export type TranscribeResult =
  | { ok: true; text: string; source: AiProvider | 'fixtures' }
  | { ok: false; reason: 'quota' | 'provider' };

/** Stage A — audio to plain text. Same contract: it never throws. */
export async function transcribeAudio(
  audio: Uint8Array,
  options: { ip: string; mediaType?: string } = { ip: '127.0.0.1' },
): Promise<TranscribeResult> {
  if (env.aiLadder.length === 0) {
    return { ok: true, text: fixtureTranscript(), source: 'fixtures' };
  }

  const quota = await spendAiCall(options.ip);
  if (!quota.allowed) return { ok: false, reason: 'quota' };

  // OpenRouter has no audio endpoint, so it simply is not on this ladder.
  const rungs = env.aiLadder.filter((which) => MODELS[which].transcribe);

  const ladderEndsAt = Date.now() + LADDER_BUDGET_MS;

  for (const [index, which] of rungs.entries()) {
    const later = rungs.slice(index + 1).map((rest) => ({ which: rest }));
    const budget = attemptBudget(which, later, ladderEndsAt);
    if (budget < 1_000) continue;

    if (which === 'openai' && !(await spendPaidCall())) {
      console.info('picksy paid ceiling reached');
      continue;
    }

    const started = Date.now();
    try {
      const result = await transcribe({
        model: transcriptionModel(which),
        audio,
        abortSignal: AbortSignal.timeout(budget),
        maxRetries: 0,
        ...(options.mediaType ? { mediaType: options.mediaType } : {}),
      });
      const text = result.text.trim();
      if (!text) throw new Error('empty transcript');
      console.info(
        `picksy stage=transcribe via=${which} ms=${Date.now() - started}`,
      );
      return { ok: true, text, source: which };
    } catch {
      console.info(
        `picksy stage=transcribe via=${which} failed ms=${Date.now() - started}`,
      );
    }
  }

  return { ok: false, reason: 'provider' };
}

function transcriptionModel(which: AiProvider) {
  const id = MODELS[which].transcribe as string;
  if (which === 'gemini') {
    return createGoogleGenerativeAI({ apiKey: env.geminiApiKey }).transcription(
      id,
    );
  }
  return createOpenAI({ apiKey: env.openaiApiKey }).transcription(id);
}
