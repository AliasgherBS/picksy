/**
 * POST /api/options/regions — suggest boxes inside one photograph
 * (§11.2, stage D of §10.1).
 *
 * On demand only. The editor asks for suggestions when the picker taps
 * "Find them for me"; nothing here ever runs by itself, and a suggestion is
 * a proposal the picker confirms, never a region in its own right.
 */
import { z } from 'zod';
import { callStage } from '@/lib/model.ts';
import { imageInputOrNull } from '@/lib/ai-input.ts';
import { callerIp, fail, notSameSite, rateLimited, sameSite } from '@/lib/http.ts';
import { limitRequest } from '@/lib/ratelimit.ts';
import { t } from '@/lib/language.ts';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

const body = z.object({ url: z.string().min(1) });

export async function POST(request: Request) {
  if (!sameSite(request)) return notSameSite();

  const limit = await limitRequest(request);
  if (!limit.ok) return rateLimited(limit.retryAfter);

  const parsed = body.safeParse(await request.json().catch(() => null));
  const url = parsed.success ? imageInputOrNull(parsed.data.url) : null;
  if (!url) return fail(400, 'bad_request', t('err.generic'));

  const result = await callStage('regions', { url }, { ip: callerIp(request) });

  if (!result.ok) {
    // An empty list is a usable answer: the editor says "draw them yourself"
    // and manual drawing is never blocked.
    if (result.reason === 'quota') {
      return Response.json(
        { regions: [], degraded: 'quota', message: t('ai.busy') },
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
