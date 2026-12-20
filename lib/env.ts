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
  BLOB_READ_WRITE_TOKEN: optionalText,
  UPSTASH_REDIS_REST_URL: z.url().optional(),
  UPSTASH_REDIS_REST_TOKEN: optionalText,
  NEXT_PUBLIC_SITE_URL: z.url().optional(),
  PICKSY_FIXTURES: optionalText,
});

const parsed = schema.safeParse({
  OPENAI_API_KEY: blank(process.env.OPENAI_API_KEY),
  BLOB_READ_WRITE_TOKEN: blank(process.env.BLOB_READ_WRITE_TOKEN),
  UPSTASH_REDIS_REST_URL: blank(process.env.UPSTASH_REDIS_REST_URL),
  UPSTASH_REDIS_REST_TOKEN: blank(process.env.UPSTASH_REDIS_REST_TOKEN),
  NEXT_PUBLIC_SITE_URL: blank(process.env.NEXT_PUBLIC_SITE_URL),
  PICKSY_FIXTURES: blank(process.env.PICKSY_FIXTURES),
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
/** Where AI answers come from. */
export type AiMode = 'openai' | 'fixtures';

const storeMode: StoreMode =
  raw.UPSTASH_REDIS_REST_URL && raw.UPSTASH_REDIS_REST_TOKEN
    ? 'upstash'
    : 'memory';

const blobMode: BlobMode = raw.BLOB_READ_WRITE_TOKEN ? 'vercel-blob' : 'local';

const fixturesForced = raw.PICKSY_FIXTURES === '1';
const aiMode: AiMode =
  fixturesForced || !raw.OPENAI_API_KEY ? 'fixtures' : 'openai';

function siteUrl(): string {
  if (raw.NEXT_PUBLIC_SITE_URL) return raw.NEXT_PUBLIC_SITE_URL.replace(/\/$/, '');
  const vercel = blank(process.env.VERCEL_PROJECT_PRODUCTION_URL) ?? blank(process.env.VERCEL_URL);
  if (vercel) return `https://${vercel}`;
  return 'http://localhost:3000';
}

export const env = {
  openaiApiKey: raw.OPENAI_API_KEY,
  blobToken: raw.BLOB_READ_WRITE_TOKEN,
  upstashUrl: raw.UPSTASH_REDIS_REST_URL,
  upstashToken: raw.UPSTASH_REDIS_REST_TOKEN,
  siteUrl: siteUrl(),
  storeMode,
  blobMode,
  aiMode,
  /** Node's own flag, read here so no other module touches process.env. */
  isProduction: process.env.NODE_ENV === 'production',
  /** True when the whole app is running on local fallbacks. */
  allLocal: storeMode === 'memory' && blobMode === 'local' && aiMode === 'fixtures',
} as const;

/** One line for the server log on boot, naming modes and never a secret. */
export function describeEnv(): string {
  return `picksy store=${env.storeMode} blob=${env.blobMode} ai=${env.aiMode}`;
}
