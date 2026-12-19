/**
 * GET /api/session/[id]/tally — the live counts, with an ETag so an idle
 * two-second poll costs a 304 (§9.7, §11.2).
 */
import { NextResponse } from 'next/server';
import { isId } from '@/lib/ids.ts';
import { readSession } from '@/lib/session.ts';
import { tally, tallyEtag } from '@/lib/vote.ts';
import { gone, notFound } from '@/lib/http.ts';

export const dynamic = 'force-dynamic';

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const { id } = await params;
  if (!isId('session', id)) return notFound();

  const result = await readSession(id);
  if (result.status === 'missing') return notFound();
  if (result.status === 'expired') return gone();

  const counts = await tally(result.session);
  const etag = tallyEtag(counts);

  if (request.headers.get('if-none-match') === etag) {
    return new NextResponse(null, {
      status: 304,
      headers: { etag, 'cache-control': 'no-store' },
    });
  }

  return NextResponse.json(counts, {
    headers: { etag, 'cache-control': 'no-store' },
  });
}
