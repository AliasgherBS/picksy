/**
 * POST /api/options/structure — one spoken sentence into per-option fields,
 * bound by index (§11.2, stage B of §10.1).
 *
 * Over the daily quota this answers 200 with an empty result and a reason,
 * not an error: §10.3 says compose degrades to manual entry, never to an
 * error screen.
 */
import { z } from 'zod';
import { callStage } from '@/lib/model.ts';
import { imageInputOrNull } from '@/lib/ai-input.ts';
import { MAX_OPTIONS } from '@/lib/limits.ts';
import { callerIp, fail, notSameSite, rateLimited, sameSite } from '@/lib/http.ts';
import { limitRequest } from '@/lib/ratelimit.ts';
import { t } from '@/lib/language.ts';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const body = z.object({
  transcript: z.string().trim().min(1).max(2000),
  options: z
    .array(z.object({ index: z.number().int().min(0).max(MAX_OPTIONS - 1), url: z.string() }))
    .min(1)
    .max(MAX_OPTIONS),
});

export async function POST(request: Request) {
  if (!sameSite(request)) return notSameSite();

  const limit = await limitRequest(request);
  if (!limit.ok) return rateLimited(limit.retryAfter);

  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail(400, 'bad_request', t('err.generic'));
  }

  const images = parsed.data.options
    .sort((a, b) => a.index - b.index)
    .map((option) => imageInputOrNull(option.url))
    .filter((url): url is string => url !== null);

  const result = await callStage(
    'structure',
    {
      transcript: parsed.data.transcript,
      optionCount: parsed.data.options.length,
      images,
    },
    { ip: callerIp(request) },
  );

  if (!result.ok) {
    if (result.reason === 'quota') {
      return Response.json(
        { question: null, options: [], degraded: 'quota', message: t('ai.busy') },
        { headers: { 'cache-control': 'no-store' } },
      );
    }
    return fail(
      result.reason === 'schema' ? 422 : 503,
      result.reason === 'schema' ? 'bad_model_output' : 'model_down',
      t('ai.busy'),
    );
  }

  return Response.json(result.data, { headers: { 'cache-control': 'no-store' } });
}
