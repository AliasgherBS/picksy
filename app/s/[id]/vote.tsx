'use client';

/**
 * The voting island (§7.2).
 *
 * One tap chooses a card. A second tap on the same card un-chooses it. The
 * pick is not sent until "Send my pick", so a mis-tap costs nothing, and a
 * voter may change their mind until the session closes (§7.2 C6).
 */
import { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { OptionCard } from '@/components/option-card';
import { OptionGrid } from '@/components/option-grid';
import { Field } from '@/components/field';
import { TallyBar } from '@/components/tally-bars';
import { Lock, Share, Spinner } from '@/components/icons';
import { ShareSheet } from '@/components/share-sheet';
import { RegionOverlay } from '@/components/region-overlay';
import { Pin } from '@/components/icons';
import { useToast } from '@/components/toast';
import { isRtl, t } from '@/lib/language.ts';
import type { Locale } from '@/lib/language.ts';
import { friendlyName } from '@/lib/client/names.ts';
import { usePoll } from '@/lib/client/poll.ts';
import type { Option, PublicSession, Tally, Vote } from '@/lib/types.ts';

type Props = {
  session: PublicSession;
  initialTally: Tally;
  yourVote: Vote | null;
  owner: boolean;
  ownerKey: string | null;
  justCreated: boolean;
};

export function VoteIsland({
  session,
  initialTally,
  yourVote,
  owner,
  ownerKey,
  justCreated,
}: Props) {
  const toast = useToast();
  const [locale, setLocale] = useState<Locale>(session.locale);
  // §9.7: poll every two seconds, back off when quiet, stop while hidden.
  const {
    data: tally,
    set: setTally,
    stopped,
  } = usePoll<Tally>(`/api/session/${session.id}/tally`, initialTally, {
    enabled: !initialTally.closed,
  });
  const [mine, setMine] = useState<Vote | null>(yourVote);
  const [chosen, setChosen] = useState<string | null>(yourVote?.optionId ?? null);
  const [reason, setReason] = useState(yourVote?.reason ?? '');
  const [name, setName] = useState(yourVote?.name ?? '');
  const [sending, setSending] = useState(false);
  const [editing, setEditing] = useState(yourVote === null);
  const [sharing, setSharing] = useState(justCreated && owner);
  const [chosenRegion, setChosenRegion] = useState<string | null>(
    yourVote?.regionId ?? null,
  );
  const [zoomed, setZoomed] = useState<Option | null>(null);

  useEffect(() => {
    // A random name cannot be chosen during render without a hydration
    // mismatch, so it fills the empty box once, on mount.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setName((current) => current || friendlyName());
  }, []);

  const closed = tally.closed || session.closedAt !== null;
  const leaderCount = Math.max(0, ...tally.counts.map((entry) => entry.count));
  const byId = useMemo(
    () => new Map(tally.counts.map((entry) => [entry.optionId, entry.count])),
    [tally],
  );
  const most = useMemo(
    () => Math.max(1, ...tally.counts.map((entry) => entry.count)),
    [tally],
  );
  const regionCounts = useMemo(() => {
    const byRegion: Record<string, number> = {};
    for (const entry of tally.counts) {
      for (const region of entry.regions) byRegion[region.regionId] = region.count;
    }
    return byRegion;
  }, [tally]);

  const send = useCallback(async () => {
    if (!chosen || sending || closed) return;
    setSending(true);
    try {
      const response = await fetch(`/api/session/${session.id}/vote`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({
          optionId: chosen,
          regionId: chosenRegion,
          name: name.trim() || null,
          reason: reason.trim() || null,
        }),
      });
      if (!response.ok) {
        const problem = await response.json().catch(() => null);
        toast(problem?.error?.message ?? t('err.generic', locale), 'warn');
        return;
      }
      const sent = (await response.json()) as { tally: Tally; yourVote: Vote };
      setTally(sent.tally);
      setMine(sent.yourVote);
      setEditing(false);
    } catch {
      toast(t('err.generic', locale), 'warn');
    } finally {
      setSending(false);
    }
  }, [
    chosen,
    chosenRegion,
    closed,
    locale,
    name,
    reason,
    sending,
    session.id,
    setTally,
    toast,
  ]);

  return (
    <>
      <header className="bar">
        <div className="wrap row" style={{ justifyContent: 'space-between' }}>
          <Link className="mark" href="/">
            picksy
          </Link>
          <div className="row">
            {closed ? (
              <span className="pill">
                <Lock size={14} /> {t('owner.closed', locale)}
              </span>
            ) : (
              <span className="pill pill-live">
                <span className="dot" /> LIVE
              </span>
            )}
            <button
              type="button"
              className={locale === 'en' ? 'pill pill-live' : 'pill'}
              aria-pressed={locale === 'en'}
              onClick={() => setLocale('en')}
            >
              en
            </button>
            <button
              type="button"
              className={locale === 'ur' ? 'pill pill-live' : 'pill'}
              aria-pressed={locale === 'ur'}
              onClick={() => setLocale('ur')}
            >
              اردو
            </button>
          </div>
        </div>
      </header>

      {stopped ? (
        <p className="sr-only" role="status">
          This session is no longer available.
        </p>
      ) : null}

      <main
        className="wrap stack votepage"
        lang={locale}
        dir={isRtl(locale) ? 'rtl' : 'ltr'}
      >
        <div className="stack" style={{ gap: 'var(--s-1)' }}>
          <h1 className={locale === 'ur' ? 'question ur' : 'question'}>
            {session.question}
          </h1>
          <p className="small muted nums">
            {tally.total === 0
              ? t('result.none', locale)
              : `${tally.total} ${tally.total === 1 ? 'pick' : 'picks'}`}
            {' · '}
            {new Date(session.createdAt).toLocaleDateString()}
          </p>
        </div>

        {owner ? (
          <div className="panel row" style={{ justifyContent: 'space-between' }}>
            <span className="small muted">
              This is your link. Share it and the picks land here, live.
            </span>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setSharing(true)}
            >
              <Share size={18} /> {t('share.title', locale)}
            </button>
          </div>
        ) : null}

        <fieldset className="votefield" disabled={closed}>
          <legend className="sr-only">
            {closed ? t('owner.closed', locale) : t('vote.prompt', locale)}
          </legend>
          <OptionGrid count={session.options.length}>
            {session.options.map((option, index) => {
              const count = byId.get(option.id) ?? 0;
              return (
                <OptionCard
                  key={option.id}
                  index={index}
                  url={option.url}
                  title={option.title}
                  price={option.price}
                  priority={index < 2}
                  chosen={chosen === option.id}
                  onChoose={
                    closed
                      ? option.regions.length
                        ? () => setZoomed(option)
                        : undefined
                      : () => {
                          // A photo holding several items cannot be answered
                          // by tapping the card: open it and ask which one.
                          if (option.regions.length) {
                            setZoomed(option);
                            return;
                          }
                          setChosen((current) =>
                            current === option.id ? null : option.id,
                          );
                          setChosenRegion(null);
                          setEditing(true);
                        }
                  }
                  badge={
                    option.regions.length ? (
                      <span className="option-regions">
                        <Pin size={12} /> {option.regions.length}
                      </span>
                    ) : (
                      index + 1
                    )
                  }
                  footer={
                    <>
                    {chosen === option.id && chosenRegion ? (
                      <p className="region-pick">
                        <span>
                          {t('vote.region', locale)}: #
                          {option.regions.findIndex((r) => r.id === chosenRegion) + 1}
                        </span>
                        <button
                          type="button"
                          className="btn btn-quiet"
                          style={{ minHeight: 32 }}
                          onClick={() => setZoomed(option)}
                        >
                          Change
                        </button>
                      </p>
                    ) : null}
                    <TallyBar
                      count={count}
                      most={most}
                      chosen={chosen === option.id}
                      leading={count > 0 && count === leaderCount}
                      label={option.title ?? `Option ${index + 1}`}
                    />
                    </>
                  }
                />
              );
            })}
          </OptionGrid>
        </fieldset>

        {!closed && editing ? (
          <div className="panel stack">
            <Field
              label={t('vote.reason', locale)}
              placeholder="suits the mehndi"
              value={reason}
              maxLength={120}
              onChange={(event) => setReason(event.target.value)}
            />
            <Field
              label={t('vote.name', locale)}
              value={name}
              maxLength={24}
              onChange={(event) => setName(event.target.value)}
            />
          </div>
        ) : null}

        {tally.reasons.length ? (
          <section className="panel stack" style={{ gap: 'var(--s-2)' }}>
            <h2 className="field-label">Reasons</h2>
            <ul className="reasons">
              {tally.reasons.map((line, index) => (
                <li key={index} className="small">
                  <span className="muted">{line.name ?? 'Someone'}</span>
                  {' — '}
                  {line.reason}
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        {owner ? (
          <OwnerControls
            sessionId={session.id}
            ownerKey={ownerKey}
            closed={closed}
            locale={locale}
          />
        ) : null}
      </main>

      {zoomed ? (
        <RegionOverlay
          option={zoomed}
          index={session.options.indexOf(zoomed)}
          counts={regionCounts}
          chosenRegionId={chosen === zoomed.id ? chosenRegion : null}
          locale={locale}
          disabled={closed}
          onPick={(regionId) => {
            setChosen(zoomed.id);
            setChosenRegion(regionId);
            setEditing(true);
            setZoomed(null);
          }}
          onClose={() => setZoomed(null)}
        />
      ) : null}

      <ShareSheet
        sessionId={session.id}
        question={session.question}
        locale={locale}
        open={sharing}
        onClose={() => setSharing(false)}
      />

      {!closed ? (
        <div className="dock">
          <div className="dock-inner">
            {mine && !editing ? (
              <div className="row" style={{ justifyContent: 'space-between' }}>
                <span className="small">{t('vote.sent', locale)}</span>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setEditing(true)}
                >
                  {t('vote.change', locale)}
                </button>
              </div>
            ) : (
              <button
                type="button"
                className="btn btn-primary btn-big"
                disabled={!chosen || sending}
                onClick={() => void send()}
              >
                {sending ? <Spinner size={18} /> : null}
                {t('vote.submit', locale)}
              </button>
            )}
          </div>
        </div>
      ) : null}
    </>
  );
}

function OwnerControls({
  sessionId,
  ownerKey,
  closed,
  locale,
}: {
  sessionId: string;
  ownerKey: string | null;
  closed: boolean;
  locale: Locale;
}) {
  const router = useRouter();
  const toast = useToast();
  const [working, setWorking] = useState(false);
  const [confirming, setConfirming] = useState(false);

  const close = async () => {
    if (!ownerKey || working) return;
    setWorking(true);
    const response = await fetch(`/api/session/${sessionId}/close`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ownerKey }),
    });
    setWorking(false);
    if (response.ok) window.location.reload();
    else toast(t('err.generic', locale), 'warn');
  };

  const remove = async () => {
    if (!ownerKey || working) return;
    setWorking(true);
    const response = await fetch(`/api/session/${sessionId}`, {
      method: 'DELETE',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ ownerKey }),
    });
    setWorking(false);
    if (response.ok) router.replace('/');
    else toast(t('err.generic', locale), 'warn');
  };

  return (
    <div className="row owner-controls">
      {!closed ? (
        <a className="btn" href={`/s/${sessionId}/result`}>
          See the verdict
        </a>
      ) : (
        <a className="btn btn-primary" href={`/s/${sessionId}/result`}>
          See the verdict
        </a>
      )}
      {!closed ? (
        <button type="button" className="btn" onClick={() => void close()} disabled={working}>
          <Lock size={16} /> {t('owner.close', locale)}
        </button>
      ) : null}
      {confirming ? (
        <>
          <span className="small muted">
            Delete this and its photos, for good?
          </span>
          <button
            type="button"
            className="btn btn-danger"
            onClick={() => void remove()}
            disabled={working}
          >
            Yes, delete
          </button>
          <button type="button" className="btn btn-quiet" onClick={() => setConfirming(false)}>
            Keep it
          </button>
        </>
      ) : (
        <button
          type="button"
          className="btn btn-quiet btn-danger"
          onClick={() => setConfirming(true)}
        >
          {t('owner.delete', locale)}
        </button>
      )}
    </div>
  );
}
