/**
 * GET /api/session/[id] — read, with `ownerKey` stripped unless the caller
 * supplies it. DELETE /api/session/[id] — owner only (§11.2, §9.6).
 */
import { NextResponse } from 'next/server';
import { isId } from '@/lib/ids.ts';
import {
  deleteSession,
  isOwner,
  publicSession,
  readSession,
} from '@/lib/session.ts';
import { fail, forbidden, gone, notFound, rateLimited } from '@/lib/http.ts';
import { limitRequest } from '@/lib/ratelimit.ts';

export const dynamic = 'force-dynamic';

type Context = { params: Promise<{ id: string }> };

export async function GET(request: Request, { params }: Context) {
  const { id } = await params;
  if (!isId('session', id)) return notFound();

  const result = await readSession(id);
  if (result.status === 'missing') return notFound();
  if (result.status === 'expired') return gone();

  const ownerKey = new URL(request.url).searchParams.get('k');
  const owner = isOwner(result.session, ownerKey);

  return NextResponse.json(
    { session: publicSession(result.session), owner },
    { headers: { 'cache-control': 'no-store' } },
  );
}

export async function DELETE(request: Request, { params }: Context) {
  const limit = await limitRequest(request);
  if (!limit.ok) return rateLimited(limit.retryAfter);

  const { id } = await params;
  if (!isId('session', id)) return notFound();

  const result = await readSession(id);
  if (result.status !== 'ok') return notFound();

  const body = (await request.json().catch(() => null)) as {
    ownerKey?: string;
  } | null;
  const ownerKey =
    body?.ownerKey ?? new URL(request.url).searchParams.get('k') ?? null;
  if (!isOwner(result.session, ownerKey)) return forbidden();

  await deleteSession(result.session);
  console.info(`picksy session deleted ${id}`);
  return new NextResponse(null, { status: 204 });
}

export async function POST() {
  return fail(405, 'method', 'That is not a thing you can do here.');
}
