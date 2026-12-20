/**
 * POST /api/session/[id]/vote — one vote per voter, overwritable (§11.2).
 */
import { NextResponse } from 'next/server';
import { isId } from '@/lib/ids.ts';
import { readSession } from '@/lib/session.ts';
import { castVote, voteInput } from '@/lib/vote.ts';
import { fail, gone, notFound, notSameSite, rateLimited, sameSite } from '@/lib/http.ts';
import { limitRequest } from '@/lib/ratelimit.ts';
import { attachVoterCookie, mintVoterId, voterIdFrom } from '@/lib/voter.ts';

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

  const parsed = voteInput.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return fail(400, 'bad_vote', 'That did not work. Try again.');
  }

  const existing = voterIdFrom(request);
  const voterId = existing ?? mintVoterId();

  const cast = await castVote(result.session, voterId, parsed.data);
  if (cast.status === 'closed') {
    return fail(409, 'closed', 'Voting has closed on this one');
  }
  if (cast.status === 'unknown_option') {
    return fail(400, 'unknown_option', 'That option is not in this session.');
  }
  if (cast.status === 'full') {
    return fail(409, 'full', 'This one has all the picks it can take.');
  }

  const response = NextResponse.json(
    { tally: cast.tally, yourVote: cast.vote },
    { headers: { 'cache-control': 'no-store' } },
  );
  return existing ? response : attachVoterCookie(response, voterId);
}
