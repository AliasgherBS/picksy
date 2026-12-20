/**
 * Health check. Round-trips one key through the store and reports which mode
 * each service is in. Never reports a key, a token or a URL with a secret in it.
 */
import { store, keys } from '@/lib/redis.ts';
import { env } from '@/lib/env.ts';

export const dynamic = 'force-dynamic';

export async function GET() {
  const probe = keys.session('healthcheck');
  const now = Date.now();
  let storeOk = false;
  try {
    await store().setJSON(probe, { now }, 60);
    const back = await store().getJSON<{ now: number }>(probe);
    storeOk = back?.now === now;
    await store().del(probe);
  } catch {
    storeOk = false;
  }

  return Response.json({
    ok: storeOk,
    store: env.storeMode,
    blob: env.blobMode,
    ai: env.aiMode,
    // Who would be asked, in order, if a stage ran right now.
    aiLadder: env.aiLadder,
  });
}
