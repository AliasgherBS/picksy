/**
 * /s/[id]/result — the verdict card (§7.1 P11, §11.1).
 *
 * Server-rendered and never cached: a verdict read from a cache is a lie.
 */
import type { Metadata } from 'next';
import { resolveSessionId } from '@/lib/slug.ts';
import { notFound } from 'next/navigation';
import { isId } from '@/lib/ids.ts';
import { publicSession, readSession } from '@/lib/session.ts';
import { tally } from '@/lib/vote.ts';
import { VerdictCard } from '@/components/verdict-card';
import { Expired } from '../expired';

export const dynamic = 'force-dynamic';

type Props = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { id: segment } = await params;
  // The link may carry a readable slug in front of the id (D50).
  const id = resolveSessionId(segment) ?? segment;
  if (!isId('session', id)) return { title: 'Not found' };
  const result = await readSession(id);
  if (result.status !== 'ok') return { title: 'This link has expired' };
  return {
    title: `Result — ${result.session.question}`,
    description: 'The answer, in one card.',
    robots: { index: false },
  };
}

export default async function ResultPage({ params }: Props) {
  const { id: segment } = await params;
  // The link may carry a readable slug in front of the id (D50).
  const id = resolveSessionId(segment) ?? segment;
  if (!isId('session', id)) notFound();

  const result = await readSession(id);
  if (result.status === 'missing') notFound();
  if (result.status === 'expired') return <Expired />;

  const counts = await tally(result.session);

  return <VerdictCard session={publicSession(result.session)} tally={counts} />;
}
