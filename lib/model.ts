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
import { createOpenAI } from '@ai-sdk/openai';
import { generateObject, transcribe } from 'ai';
import { env } from './env.ts';
import { spendAiCall } from './ratelimit.ts';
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
 * §10.2. Both ids resolve in the installed provider catalogue; the live probe
 * is not possible without a key on this build (DECISIONS.md D17).
 */
export const MODELS = {
  /** Extraction-grade work. */
  terra: 'gpt-6.1-terra',
  /** Everything else. */
  luna: 'gpt-6-luna',
  /** The cheapest listed transcription model. */
  transcribe: 'gpt-4o-mini-transcribe',
} as const;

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
  | { ok: true; data: StageOutput[S]; source: 'model' | 'fixtures' }
  /** Over the daily quota: degrade to manual entry, never an error (§10.3). */
  | { ok: false; reason: 'quota' }
  /** The model answered with something the schema refuses (§10.4 rule 1). */
  | { ok: false; reason: 'schema' }
  /** The provider is down, slow or over budget. */
  | { ok: false; reason: 'provider' };

const STAGE_MODEL: Record<Stage, string> = {
  structure: MODELS.luna,
  describe: MODELS.luna,
  regions: MODELS.terra,
};

function provider() {
  return createOpenAI({ apiKey: env.openaiApiKey });
}

/** §10.3: the model always sees a small image, and always at low detail. */
function imagePart(url: string) {
  return {
    type: 'image' as const,
    image: url,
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

function messagesFor<S extends Stage>(stage: S, input: StageInput[S]) {
  if (stage === 'structure') {
    const typed = input as StageInput['structure'];
    return {
      system: structurePrompt(typed.optionCount),
      content: [
        { type: 'text' as const, text: `Transcript: ${typed.transcript}` },
        ...typed.images.map(imagePart),
      ],
    };
  }
  const typed = input as StageInput['describe'];
  return {
    system: stage === 'describe' ? DESCRIBE_PROMPT : REGIONS_PROMPT,
    content: [imagePart(typed.url)],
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
  if (env.aiMode === 'fixtures') {
    return { ok: true, data: fixtureFor(stage, input), source: 'fixtures' };
  }

  const quota = await spendAiCall(options.ip);
  if (!quota.allowed) return { ok: false, reason: 'quota' };

  const started = Date.now();
  try {
    const { system, content } = messagesFor(stage, input);
    const result = await generateObject({
      model: provider()(STAGE_MODEL[stage]),
      schema: schemaFor(stage),
      maxOutputTokens: MAX_OUT[stage],
      system,
      messages: [{ role: 'user', content }],
    });

    // §10.4 rule 1: never trust the shape, even from a structured call.
    const parsed = schemaFor(stage).safeParse(result.object);
    if (!parsed.success) return { ok: false, reason: 'schema' };

    let data = parsed.data as StageOutput[S];
    if (stage === 'regions') {
      const typed = data as RegionsOutput;
      data = { regions: insideTheFrame(typed.regions) } as StageOutput[S];
    }

    // §9.5: stage and timing only. Never the transcript, never a URL.
    console.info(`picksy stage=${stage} ms=${Date.now() - started}`);
    return { ok: true, data, source: 'model' };
  } catch {
    console.info(`picksy stage=${stage} failed ms=${Date.now() - started}`);
    return { ok: false, reason: 'provider' };
  }
}

export type TranscribeResult =
  | { ok: true; text: string; source: 'model' | 'fixtures' }
  | { ok: false; reason: 'quota' | 'provider' };

/** Stage A — audio to plain text. Same contract: it never throws. */
export async function transcribeAudio(
  audio: Uint8Array,
  options: { ip: string; mediaType?: string } = { ip: '127.0.0.1' },
): Promise<TranscribeResult> {
  if (env.aiMode === 'fixtures') {
    return { ok: true, text: fixtureTranscript(), source: 'fixtures' };
  }

  const quota = await spendAiCall(options.ip);
  if (!quota.allowed) return { ok: false, reason: 'quota' };

  const started = Date.now();
  try {
    const result = await transcribe({
      model: provider().transcription(MODELS.transcribe),
      audio,
      ...(options.mediaType ? { mediaType: options.mediaType } : {}),
    });
    console.info(`picksy stage=transcribe ms=${Date.now() - started}`);
    return { ok: true, text: result.text.trim(), source: 'model' };
  } catch {
    console.info(`picksy stage=transcribe failed ms=${Date.now() - started}`);
    return { ok: false, reason: 'provider' };
  }
}
