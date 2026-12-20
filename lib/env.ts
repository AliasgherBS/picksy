/**
 * Parsed, validated environment. The only file in Picksy that reads
 * `process.env` (§13.4). Server-only.
 *
 * PLAN.md §13.4 has `lib/env.ts` throw on a missing variable. This build runs
 * with no credentials at all, so each service variable is optional and the
 * file reports a *mode* per service instead. A variable that is present but
 * malformed still throws, naming itself. See DECISIONS.md D0.
 */
import { z } from 'zod';

/** Treat an empty or whitespace-only variable as absent. */
const optionalText = z
  .string()
  .trim()
  .min(1)
  .optional()
  .catch(undefined);

const blank = (value: string | undefined) =>
  value === undefined || value.trim() === '' ? undefined : value;

const schema = z.object({
  OPENAI_API_KEY: optionalText,
  OPENROUTER_API_KEY: optionalText,
  GEMINI_API_KEY: optionalText,
  BLOB_READ_WRITE_TOKEN: optionalText,
  UPSTASH_REDIS_REST_URL: z.url().optional(),
  UPSTASH_REDIS_REST_TOKEN: optionalText,
  NEXT_PUBLIC_SITE_URL: z.url().optional(),
  PICKSY_FIXTURES: optionalText,
  PICKSY_PAID_FALLBACK: optionalText,
});

const parsed = schema.safeParse({
  OPENAI_API_KEY: blank(process.env.OPENAI_API_KEY),
  OPENROUTER_API_KEY: blank(process.env.OPENROUTER_API_KEY),
  GEMINI_API_KEY: blank(process.env.GEMINI_API_KEY),
  BLOB_READ_WRITE_TOKEN: blank(process.env.BLOB_READ_WRITE_TOKEN),
  // Upstash documents one pair of names and Vercel's marketplace integration
  // writes another. Accept both, preferring the documented pair, so that
  // provisioning the store a different way later cannot drop the app back on
  // the memory fallback without a word (DECISIONS.md D43).
  UPSTASH_REDIS_REST_URL: blank(
    process.env.UPSTASH_REDIS_REST_URL ?? process.env.KV_REST_API_URL,
  ),
  UPSTASH_REDIS_REST_TOKEN: blank(
    process.env.UPSTASH_REDIS_REST_TOKEN ?? process.env.KV_REST_API_TOKEN,
  ),
  NEXT_PUBLIC_SITE_URL: blank(process.env.NEXT_PUBLIC_SITE_URL),
  PICKSY_FIXTURES: blank(process.env.PICKSY_FIXTURES),
  PICKSY_PAID_FALLBACK: blank(process.env.PICKSY_PAID_FALLBACK),
});

if (!parsed.success) {
  const bad = parsed.error.issues
    .map((issue) => `${issue.path.join('.')}: ${issue.message}`)
    .join('; ');
  throw new Error(
    `Picksy environment is malformed. ${bad}. ` +
      'Leave a variable unset to use the local fallback; do not set it to a bad value.',
  );
}

const raw = parsed.data;

/** Where sessions and votes live. */
export type StoreMode = 'upstash' | 'memory';
/** Where uploaded photographs live. */
export type BlobMode = 'vercel-blob' | 'local';
/**
 * Who answers an AI call, cheapest first (DECISIONS.md D32). The free rungs
 * are tried in order; a paid provider is only ever the last one.
 */
export type AiProvider = 'gemini' | 'openrouter' | 'openai';
/** Where AI answers come from: the first rung of the ladder, or nowhere. */
export type AiMode = AiProvider | 'fixtures';

const storeMode: StoreMode =
  raw.UPSTASH_REDIS_REST_URL && raw.UPSTASH_REDIS_REST_TOKEN
    ? 'upstash'
    : 'memory';

const blobMode: BlobMode = raw.BLOB_READ_WRITE_TOKEN ? 'vercel-blob' : 'local';

const fixturesForced = raw.PICKSY_FIXTURES === '1';

/** `PICKSY_PAID_FALLBACK=0` refuses to spend money, ever. */
const paidAllowed = raw.PICKSY_PAID_FALLBACK !== '0';

/**
 * Free providers first, in order of how much headroom each has: Gemini's free
 * tier is the roomiest, OpenRouter's free models are capped at a few dozen
 * calls a day, and OpenAI is metered against a real balance.
 */
const aiLadder: readonly AiProvider[] = fixturesForced
  ? []
  : ([
      raw.GEMINI_API_KEY ? 'gemini' : null,
      raw.OPENROUTER_API_KEY ? 'openrouter' : null,
      raw.OPENAI_API_KEY && paidAllowed ? 'openai' : null,
    ].filter(Boolean) as AiProvider[]);

const aiMode: AiMode = aiLadder.length === 0 ? 'fixtures' : aiLadder[0];

function siteUrl(): string {
  if (raw.NEXT_PUBLIC_SITE_URL) return raw.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');
  const vercel = blank(process.env.VERCEL_PROJECT_PRODUCTION_URL) ?? blank(process.env.VERCEL_URL);
  if (vercel) return `https://${vercel}`;
  return 'http://localhost:3000';
}

export const env = {
  openaiApiKey: raw.OPENAI_API_KEY,
  openrouterApiKey: raw.OPENROUTER_API_KEY,
  geminiApiKey: raw.GEMINI_API_KEY,
  blobToken: raw.BLOB_READ_WRITE_TOKEN,
  upstashUrl: raw.UPSTASH_REDIS_REST_URL,
  upstashToken: raw.UPSTASH_REDIS_REST_TOKEN,
  siteUrl: siteUrl(),
  storeMode,
  blobMode,
  aiMode,
  aiLadder,
  paidAllowed,
  /** Node's own flag, read here so no other module touches process.env. */
  isProduction: process.env.NODE_ENV === 'production',
  /** True when the whole app is running on local fallbacks. */
  allLocal: storeMode === 'memory' && blobMode === 'local' && aiMode === 'fixtures',
} as const;

/** One line for the server log on boot, naming modes and never a secret. */
export function describeEnv(): string {
  const ladder = env.aiLadder.length > 0 ? env.aiLadder.join('>') : 'fixtures';
  return `picksy store=${env.storeMode} blob=${env.blobMode} ai=${ladder}`;
}
