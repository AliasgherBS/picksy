'use client';

/**
 * The verdict card (§5.3, §7.1 P11, §W18).
 *
 * A poll ends in a bar chart. Picksy ends in one card a person can screenshot
 * straight back into the group chat: who won, by how much, and the two or
 * three things people said. It is drawn twice — once as DOM for the page and
 * once onto a canvas for the download — because a canvas is the only way to
 * hand someone a real image file without shipping a rendering library.
 */
import { useRef, useState } from 'react';
import NextImage from 'next/image';
import { Check, Download, PicksyMark, Share } from './icons';
import { isRtl, t } from '@/lib/language.ts';
import type { PublicSession, Region, Tally } from '@/lib/types.ts';

const CARD_W = 1080;
const CARD_H = 1350;

const INK = '#191511';
const INK_SOFT = '#6b6257';
const PAPER = '#fbf8f3';
const CARD = '#ffffff';
const LINE = '#e8e1d6';
const ACCENT = '#c2410c';

const FONT = `ui-sans-serif, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", sans-serif`;

type Standing = {
  leaderId: string | null;
  leaderCount: number;
  runnerUpCount: number;
  tie: boolean;
  total: number;
};

/**
 * The same arithmetic as `standing()` in `lib/vote.ts`, repeated here because
 * that file is server-only (§12.1) and this card is drawn in the browser.
 */
function standingOf(tally: Tally): Standing {
  const sorted = [...tally.counts].sort((a, b) => b.count - a.count);
  const top = sorted[0];
  const second = sorted[1];
  if (!top || top.count === 0) {
    return { leaderId: null, leaderCount: 0, runnerUpCount: 0, tie: false, total: tally.total };
  }
  const tie = Boolean(second && second.count === top.count);
  return {
    leaderId: tie ? null : top.optionId,
    leaderCount: top.count,
    runnerUpCount: second?.count ?? 0,
    tie,
    total: tally.total,
  };
}

/** The region of the winning photo that most people tapped, if any did. */
function leadingRegion(
  entry: Tally['counts'][number] | undefined,
  regions: Region[],
): Region | null {
  if (!entry || regions.length === 0) return null;
  const sorted = [...entry.regions].sort((a, b) => b.count - a.count);
  const top = sorted[0];
  if (!top || top.count === 0) return null;
  return regions.find((region) => region.id === top.regionId) ?? null;
}

function regionName(region: Region, regions: Region[]): string {
  const index = regions.findIndex((one) => one.id === region.id);
  return region.label?.trim() || `the one marked ${index + 1}`;
}

/* --- canvas helpers ------------------------------------------------------ */

function wrap(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number,
  maxLines: number,
): string[] {
  const words = text.split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let line = '';
  for (const word of words) {
    const next = line ? `${line} ${word}` : word;
    if (ctx.measureText(next).width <= maxWidth || !line) {
      line = next;
    } else {
      lines.push(line);
      line = word;
      if (lines.length === maxLines) break;
    }
  }
  if (lines.length < maxLines && line) lines.push(line);
  if (lines.length === maxLines && words.length) {
    const last = lines[maxLines - 1]!;
    if (ctx.measureText(text).width > maxWidth * maxLines) {
      let cut = last;
      while (cut && ctx.measureText(`${cut}…`).width > maxWidth) cut = cut.slice(0, -1);
      lines[maxLines - 1] = `${cut}…`;
    }
  }
  return lines;
}

function roundRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function loadImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const image = new Image();
    // Blob storage answers with `access-control-allow-origin: *`, so the
    // canvas stays untainted and `toBlob` is allowed to hand back a file.
    if (!url.startsWith('data:') && !url.startsWith('/')) image.crossOrigin = 'anonymous';
    image.onload = () => resolve(image);
    image.onerror = () => resolve(null);
    image.src = url;
  });
}

/* --- the component ------------------------------------------------------- */

export function VerdictCard({
  session,
  tally,
}: {
  session: PublicSession;
  tally: Tally;
}) {
  const [busy, setBusy] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  const locale = session.locale;
  const place = standingOf(tally);
  const winner =
    session.options.find((option) => option.id === place.leaderId) ?? null;
  const entry = tally.counts.find((one) => one.optionId === place.leaderId);
  const region = winner ? leadingRegion(entry, winner.regions) : null;
  const regionLine = region && winner ? regionName(region, winner.regions) : null;

  const headline = (() => {
    if (place.total === 0) return t('result.none', locale);
    if (place.tie) return t('result.tie', locale);
    const name = (winner?.title ?? "").trim() || 'That one';
    return t(tally.closed ? 'result.winner' : 'result.leading', locale, { option: name });
  })();

  const margin =
    place.total === 0
      ? 'Send the link to a few more people.'
      : `${place.leaderCount} of ${place.total} ${place.total === 1 ? 'pick' : 'picks'}` +
        (place.tie || place.leaderCount === place.runnerUpCount
          ? ''
          : ` · ahead by ${place.leaderCount - place.runnerUpCount}`);

  const reasons = tally.reasons
    .filter((one) => !place.leaderId || one.optionId === place.leaderId)
    .slice(0, 3);
  const said = reasons.length > 0 ? reasons : tally.reasons.slice(0, 3);

  const voters = said.map((one) => one.name).filter(Boolean) as string[];

  const paint = async (): Promise<Blob | null> => {
    const element = canvas.current;
    if (!element) return null;
    const ctx = element.getContext('2d');
    if (!ctx) return null;

    element.width = CARD_W;
    element.height = CARD_H;
    ctx.fillStyle = PAPER;
    ctx.fillRect(0, 0, CARD_W, CARD_H);

    const pad = 72;
    let y = pad + 20;

    // Wordmark
    ctx.fillStyle = ACCENT;
    ctx.font = `700 34px ${FONT}`;
    ctx.fillText('picksy', pad, y);
    y += 56;

    // The question
    ctx.fillStyle = INK;
    ctx.font = `650 56px ${FONT}`;
    for (const line of wrap(ctx, session.question, CARD_W - pad * 2, 2)) {
      y += 64;
      ctx.fillText(line, pad, y);
    }
    y += 44;

    // The photograph, cropped to the winning region when one leads
    const box = { x: pad, y, w: CARD_W - pad * 2, h: 560 };
    ctx.fillStyle = CARD;
    roundRect(ctx, box.x, box.y, box.w, box.h, 20);
    ctx.fill();
    ctx.strokeStyle = LINE;
    ctx.lineWidth = 2;
    ctx.stroke();

    const source = winner?.url ?? session.options[0]?.url ?? null;
    const image = source ? await loadImage(source) : null;
    if (image) {
      const sx = region ? region.x * image.width : 0;
      const sy = region ? region.y * image.height : 0;
      const sw = region ? region.w * image.width : image.width;
      const sh = region ? region.h * image.height : image.height;
      const scale = Math.max(box.w / sw, box.h / sh);
      const dw = sw * scale;
      const dh = sh * scale;
      ctx.save();
      roundRect(ctx, box.x, box.y, box.w, box.h, 20);
      ctx.clip();
      ctx.drawImage(
        image,
        sx,
        sy,
        sw,
        sh,
        box.x + (box.w - dw) / 2,
        box.y + (box.h - dh) / 2,
        dw,
        dh,
      );
      ctx.restore();
    }
    y += box.h + 76;

    // The verdict
    ctx.fillStyle = INK;
    ctx.font = `700 64px ${FONT}`;
    for (const line of wrap(ctx, headline, CARD_W - pad * 2, 2)) {
      ctx.fillText(line, pad, y);
      y += 74;
    }

    if (regionLine) {
      ctx.fillStyle = ACCENT;
      ctx.font = `600 36px ${FONT}`;
      ctx.fillText(regionLine, pad, y);
      y += 52;
    }

    ctx.fillStyle = INK_SOFT;
    ctx.font = `500 38px ${FONT}`;
    ctx.fillText(
      session.mode === 'shop' && winner?.price?.trim()
        ? `${winner.price.trim()} · ${margin}`
        : margin,
      pad,
      y,
    );
    y += 30;

    // What people said
    ctx.font = `400 32px ${FONT}`;
    for (const one of said) {
      y += 50;
      if (y > CARD_H - 150) break;
      ctx.fillStyle = INK;
      const text = one.name ? `${one.name} — ${one.reason}` : one.reason;
      const [line] = wrap(ctx, text, CARD_W - pad * 2, 1);
      ctx.fillText(line ?? '', pad, y);
    }

    // Footer
    ctx.fillStyle = LINE;
    ctx.fillRect(pad, CARD_H - 120, CARD_W - pad * 2, 2);
    ctx.fillStyle = INK_SOFT;
    ctx.font = `500 30px ${FONT}`;
    ctx.fillText(
      session.mode === 'shop' ? 'Order confirmed with Picksy' : 'Asked and answered with Picksy',
      pad,
      CARD_H - 62,
    );

    return new Promise((resolve) => {
      try {
        element.toBlob((blob) => resolve(blob), 'image/png');
      } catch {
        resolve(null);
      }
    });
  };

  const save = async () => {
    setBusy(true);
    setNote(null);
    try {
      const blob = await paint();
      if (!blob) {
        setNote('Could not make the image. Screenshot this page instead.');
        return;
      }
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `picksy-${session.id}.png`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
    } catch {
      setNote('Could not make the image. Screenshot this page instead.');
    } finally {
      setBusy(false);
    }
  };

  const share = async () => {
    const url = `${location.origin}/s/${session.id}`;
    const text = `${headline} — ${session.question}`;
    try {
      if (navigator.share) {
        await navigator.share({ title: session.question, text, url });
        return;
      }
      await navigator.clipboard.writeText(`${text}\n${url}`);
      setNote(t('share.copied', locale));
    } catch {
      // A cancelled share sheet is not an error.
    }
  };

  return (
    <main className="wrap verdict-page">
      <article className="verdict" lang={locale} dir={isRtl(locale) ? 'rtl' : 'ltr'}>
        <header className="verdict-head">
          <PicksyMark size={26} />
          <p className="small muted">{session.question}</p>
        </header>

        {winner?.url ? (
          <div className="verdict-photo">
            <NextImage
              src={winner.url}
              alt={winner.title ?? 'The winner'}
              fill
              sizes="(max-width: 640px) 100vw, 560px"
              unoptimized={winner.url.startsWith('data:')}
            />
            {region ? (
              <span
                className="verdict-region"
                style={{
                  left: `${region.x * 100}%`,
                  top: `${region.y * 100}%`,
                  width: `${region.w * 100}%`,
                  height: `${region.h * 100}%`,
                }}
              >
                <Check size={18} />
              </span>
            ) : null}
          </div>
        ) : null}

        <h1 className="verdict-headline">{headline}</h1>
        {regionLine ? <p className="verdict-region-line">{regionLine}</p> : null}

        {session.mode === 'shop' && winner ? (
          <dl className="order-line">
            <div>
              <dt>Item</dt>
              <dd>{(winner.title ?? "").trim() || 'The chosen one'}</dd>
            </div>
            {winner.price?.trim() ? (
              <div>
                <dt>Price</dt>
                <dd className="nums">{winner.price.trim()}</dd>
              </div>
            ) : null}
            <div>
              <dt>Chosen by</dt>
              <dd>
                {voters.length > 0
                  ? voters.join(', ')
                  : `${place.leaderCount} of ${place.total}`}
              </dd>
            </div>
          </dl>
        ) : (
          <p className="verdict-margin nums">{margin}</p>
        )}

        {said.length > 0 ? (
          <ul className="verdict-said">
            {said.map((one, index) => (
              <li key={index}>
                {one.name ? <b>{one.name}</b> : null}
                {one.name ? ' — ' : null}
                {one.reason}
              </li>
            ))}
          </ul>
        ) : null}

        <footer className="verdict-foot small muted">
          {tally.closed ? 'Voting is closed.' : 'Voting is still open.'}
        </footer>
      </article>

      <div className="verdict-actions">
        <button type="button" className="btn btn-primary" onClick={() => void save()} disabled={busy}>
          <Download size={18} /> {t('result.save', locale)}
        </button>
        <button type="button" className="btn" onClick={() => void share()}>
          <Share size={18} /> Share result
        </button>
        <a className="btn btn-quiet" href={`/s/${session.id}`}>
          Back to the picks
        </a>
      </div>
      {note ? <p className="small muted center">{note}</p> : null}

      <canvas ref={canvas} className="offscreen" aria-hidden="true" />
    </main>
  );
}
