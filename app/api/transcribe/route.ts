/**
 * POST /api/transcribe — audio to text (§11.2, stage A of §10.1).
 *
 * §9.5: the transcript is never logged. Only the stage and its timing are.
 */
import { MAX_AUDIO_BYTES } from '@/lib/limits.ts';
import { transcribeAudio } from '@/lib/model.ts';
import { callerIp, fail, notSameSite, rateLimited, sameSite } from '@/lib/http.ts';
import { limitRequest } from '@/lib/ratelimit.ts';
import { t } from '@/lib/language.ts';

export const dynamic = 'force-dynamic';
export const maxDuration = 30;

export async function POST(request: Request) {
  if (!sameSite(request)) return notSameSite();

  const limit = await limitRequest(request);
  if (!limit.ok) return rateLimited(limit.retryAfter);

  const form = await request.formData().catch(() => null);
  const audio = form?.get('audio');
  if (!(audio instanceof File)) {
    return fail(400, 'no_audio', 'No recording arrived.');
  }
  if (audio.size > MAX_AUDIO_BYTES) {
    return fail(413, 'too_big', 'That recording is too long. Keep it under a minute.');
  }

  const mimeType =
    typeof form?.get('mimeType') === 'string'
      ? (form.get('mimeType') as string)
      : audio.type;

  const result = await transcribeAudio(new Uint8Array(await audio.arrayBuffer()), {
    ip: callerIp(request),
    mediaType: mimeType.split(';')[0] || undefined,
  });

  if (!result.ok) {
    return result.reason === 'quota'
      ? fail(429, 'ai_quota', t('ai.busy'))
      : fail(503, 'model_down', t('ai.busy'));
  }

  return Response.json(
    { text: result.text },
    { headers: { 'cache-control': 'no-store' } },
  );
}
