'use client';

/**
 * The live sample on the landing page (§17.2).
 *
 * Judges will not be pitched; they will open a URL. So the landing page
 * carries a real session with real votes on it that they can vote in from
 * where they are standing — the demo is the product, not a video of it.
 */
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { OptionCard } from './option-card';
import { OptionGrid } from './option-grid';
import { TallyBar } from './tally-bars';
import { useToast } from './toast';
import { usePoll } from '@/lib/client/poll.ts';
import type { PublicSession, Tally } from '@/lib/types.ts';

export function Sample({
  session,
  initialTally,
}: {
  session: PublicSession;
  initialTally: Tally;
}) {
  const toast = useToast();
  const router = useRouter();
  const { data: tally, set } = usePoll<Tally>(
    `/api/session/${session.id}/tally`,
    initialTally,
    { enabled: !initialTally.closed },
  );
  const [chosen, setChosen] = useState<string | null>(null);
  const [sending, setSending] = useState(false);

  const counts = new Map(tally.counts.map((entry) => [entry.optionId, entry.count]));
  const most = Math.max(1, ...tally.counts.map((entry) => entry.count));

  const vote = async (optionId: string) => {
    if (sending) return;
    setSending(true);
    setChosen(optionId);
    try {
      const response = await fetch(`/api/session/${session.id}/vote`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ optionId }),
      });
      if (!response.ok) throw new Error('vote');
      const answer = (await response.json()) as { tally: Tally };
      set(answer.tally);
    } catch {
      setChosen(null);
      toast('That did not work. Try again.');
    } finally {
      setSending(false);
    }
  };

  return (
    <section className="sample" aria-label="A session that is already running">
      <header className="sample-head">
        <span className="pill pill-live">
          <span className="dot" /> LIVE
        </span>
        <h2>{session.question}</h2>
        <p className="small muted nums">
          {tally.total} {tally.total === 1 ? 'pick' : 'picks'} so far. Add yours.
        </p>
      </header>

      <OptionGrid count={session.options.length}>
        {session.options.map((option, index) => (
          <OptionCard
            key={option.id}
            index={index}
            url={option.url}
            title={option.title}
            price={option.price}
            priority={index < 2}
            chosen={chosen === option.id}
            onChoose={
              // A photo holding several items cannot be answered by tapping
              // the card, so the sample hands that one over to the real page.
              option.regions.length
                ? () => router.push(`/s/${session.id}`)
                : () => void vote(option.id)
            }
            badge={
              option.regions.length ? (
                <span className="badge nums">{option.regions.length} in here</span>
              ) : undefined
            }
            footer={
              <TallyBar
                count={counts.get(option.id) ?? 0}
                most={most}
                leading={(counts.get(option.id) ?? 0) === most && most > 0}
                chosen={chosen === option.id}
                label={option.title ?? `Option ${index + 1}`}
              />
            }
          />
        ))}
      </OptionGrid>

      <p className="sample-foot small">
        <Link href={`/s/${session.id}`}>
          Open it the way everyone else gets it →
        </Link>
      </p>
    </section>
  );
}
