/**
 * /s/[id] — the vote page (§7.2, §11.1).
 *
 * Server-rendered shell so the first paint carries the question and the
 * photographs, then the voting island hydrates over it. `no-store`: a tally
 * must never come from a cache.
 */
import type { Metadata } from 'next';
import { resolveSessionId } from '@/lib/slug.ts';
import { notFound } from 'next/navigation';
import { isId } from '@/lib/ids.ts';
import { publicSession, readSession } from '@/lib/session.ts';
import { tally } from '@/lib/vote.ts';
import { currentVoterId } from '@/lib/voter.ts';
import { voteOf } from '@/lib/vote.ts';
import { VoteIsland } from './vote';
import { Expired } from './expired';

export const dynamic = 'force-dynamic';

type Props = {
  params: Promise<{ id: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id: segment } = await params;
  // The link may carry a readable slug in front of the id (D50).
  const id = resolveSessionId(segment) ?? segment;
  if (!isId('session', id)) return { title: 'Not found' };
  const result = await readSession(id);
  if (result.status !== 'ok') return { title: 'This link has expired' };
  return {
    title: result.session.question,
    description: 'Tap the one you like. No sign-up.',
    openGraph: { title: result.session.question, description: 'Tap the one you like.' },
    robots: { index: false },
  };
}

export default async function SessionPage({ params, searchParams }: Props) {
  const { id: segment } = await params;
  // The link may carry a readable slug in front of the id (D50).
  const id = resolveSessionId(segment) ?? segment;
  if (!isId('session', id)) notFound();

  const result = await readSession(id);
  if (result.status === 'missing') notFound();
  if (result.status === 'expired') return <Expired />;

  const query = await searchParams;
  const supplied = typeof query.k === 'string' ? query.k : null;
  const owner = supplied !== null && supplied === result.session.ownerKey;

  const voterId = await currentVoterId();
  const [counts, yourVote] = await Promise.all([
    tally(result.session),
    voteOf(result.session.id, voterId),
  ]);

  return (
    <VoteIsland
      session={publicSession(result.session)}
      initialTally={counts}
      yourVote={yourVote}
      owner={owner}
      ownerKey={owner ? supplied : null}
      justCreated={query.new === '1'}
    />
  );
}
