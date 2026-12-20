'use client';

/**
 * Sending the link (§7.1 P9, §W10). WhatsApp first, because that is where
 * these conversations already happen; `navigator.share` where the device has
 * it; and a clipboard copy that is always present as the fallback.
 *
 * The ownerKey is never in anything this component shares (§9.6).
 */
import { useCallback, useEffect, useState } from 'react';
import { Copy, Share, WhatsApp, X } from './icons';
import { useToast } from './toast';
import { t } from '@/lib/language.ts';
import { sessionPath } from '@/lib/slug.ts';
import type { Locale } from '@/lib/language.ts';

export function shareableUrl(
  sessionId: string,
  question?: string | null,
  optionTitles: readonly (string | null | undefined)[] = [],
): string {
  return `${window.location.origin}${sessionPath(sessionId, question, optionTitles)}`;
}

export function ShareSheet({
  sessionId,
  question,
  optionTitles = [],
  locale = 'en',
  open,
  onClose,
}: {
  sessionId: string;
  question: string;
  /** Used to make the link readable when the question alone will not do. */
  optionTitles?: readonly (string | null | undefined)[];
  locale?: Locale;
  open: boolean;
  onClose: () => void;
}) {
  const toast = useToast();
  const [url, setUrl] = useState('');
  const [canShare, setCanShare] = useState(false);

  useEffect(() => {
    // The origin and the share capability are both browser facts, so neither
    // can be read during render without a hydration mismatch.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setUrl(shareableUrl(sessionId, question, optionTitles));
    setCanShare(typeof navigator !== 'undefined' && 'share' in navigator);
    // optionTitles is a fresh array each render; its contents are what
    // matter, so depend on the joined string rather than the identity.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionId, question, optionTitles.join('\u0000')]);

  const message = `${question}\n${url}`;

  const copy = useCallback(async () => {
    try {
      await navigator.clipboard.writeText(url);
      toast(t('share.copied', locale));
    } catch {
      // A denied clipboard is not an error worth a dialog: the input below
      // holds the link and is already selected.
      toast(url);
    }
  }, [locale, toast, url]);

  const native = useCallback(async () => {
    try {
      await navigator.share({ title: 'Picksy', text: question, url });
    } catch {
      /* dismissed */
    }
  }, [question, url]);

  if (!open) return null;

  return (
    <div
      className="sheet-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label={t('share.title', locale)}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <div className="sheet">
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2 style={{ fontSize: 'var(--t-20)' }}>{t('share.title', locale)}</h2>
          <button
            type="button"
            className="icon-btn"
            aria-label="Close"
            onClick={onClose}
          >
            <X size={20} />
          </button>
        </div>

        <a
          className="btn btn-primary btn-big"
          href={`https://wa.me/?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noreferrer"
          style={{ textDecoration: 'none', color: '#fff' }}
        >
          <WhatsApp size={20} /> {t('share.whatsapp', locale)}
        </a>

        {canShare ? (
          <button type="button" className="btn btn-big" onClick={() => void native()}>
            <Share size={18} /> More ways to send
          </button>
        ) : null}

        <div className="row sheet-link">
          <input
            className="input"
            readOnly
            value={url}
            onFocus={(event) => event.currentTarget.select()}
            aria-label="Link"
          />
          <button type="button" className="btn" onClick={() => void copy()}>
            <Copy size={18} /> {t('share.copy', locale)}
          </button>
        </div>

        <p className="tiny faint">
          Anyone with this link can see the photos and vote. Nobody needs an
          account.
        </p>
      </div>
    </div>
  );
}
