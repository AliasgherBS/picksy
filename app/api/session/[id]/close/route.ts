/**
 * POST /api/session/[id]/close — owner only (§11.2, §9.6). Freezes the result.
 */
import { NextResponse } from 'next/server';
import { isId } from '@/lib/ids.ts';
import { closeSession, isOwner, readSession } from '@/lib/session.ts';
import { forbidden, gone, notFound, notSameSite, rateLimited, sameSite } from '@/lib/http.ts';
import { limitRequest } from '@/lib/ratelimit.ts';

export const dynamic = 'force-dynamic';

export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  if (!sameSite(request)) return notSameSite();

  const limit = await limitRequest(request);
  if (!limit.ok) return rateLimited(limit.retryAfter);

  const { id } = await params;
  if (!isId('session', id)) return notFound();

  const result = await readSession(id);
  if (result.status === 'missing') return notFound();
  if (result.status === 'expired') return gone();

  const body = (await request.json().catch(() => null)) as {
    ownerKey?: string;
  } | null;
  if (!isOwner(result.session, body?.ownerKey ?? null)) return forbidden();

  await closeSession(result.session);
  console.info(`picksy session closed ${id}`);
  return NextResponse.json({ closed: true });
}
