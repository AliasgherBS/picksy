'use client';

/**
 * One option: image at 4:5, title and price beneath, and a tap target that is
 * the whole card (§8.2, §8.9).
 *
 * The same card serves compose and voting. Give it `onChoose` and it becomes a
 * real `<button>`; leave it off and it is a plain figure with whatever the
 * caller puts in `footer`.
 */
import NextImage from 'next/image';
import type { ReactNode } from 'react';
import { Check } from './icons';

export type OptionCardProps = {
  index: number;
  url: string;
  title: string | null;
  price: string | null;
  /** The whole card is the control. */
  onChoose?: () => void;
  chosen?: boolean;
  /** The first two images are the LCP element (§15.3). */
  priority?: boolean;
  /** Top-left overlay: the option number, or a region count. */
  badge?: ReactNode;
  /** Top-right overlay: a remove button in compose. */
  corner?: ReactNode;
  /** Under the title: edit fields in compose, a tally bar when voting. */
  footer?: ReactNode;
  /** Replaces the title block entirely. */
  body?: ReactNode;
  lang?: string;
};

function altFor(title: string | null, index: number): string {
  return title?.trim() ? title : `Option ${index + 1}`;
}

export function OptionCard({
  index,
  url,
  title,
  price,
  onChoose,
  chosen,
  priority,
  badge,
  corner,
  footer,
  body,
  lang,
}: OptionCardProps) {
  const picture = (
    <span className="option-shot">
      <NextImage
        src={url}
        alt={altFor(title, index)}
        fill
        sizes="(max-width: 767px) 50vw, (max-width: 1023px) 33vw, 280px"
        priority={priority}
        loading={priority ? undefined : 'lazy'}
        unoptimized={url.startsWith('data:')}
      />
      {badge ? <span className="option-badge">{badge}</span> : null}
      {chosen ? (
        <span className="option-tick" aria-hidden="true">
          <Check size={18} />
        </span>
      ) : null}
    </span>
  );

  const caption = body ?? (
    <span className="option-text">
      <span className="option-title" lang={lang} dir="auto">
        {title?.trim() || `Option ${index + 1}`}
      </span>
      {price?.trim() ? (
        <span className="option-price nums">{price}</span>
      ) : null}
    </span>
  );

  if (onChoose) {
    return (
      <div className={chosen ? 'option option-chosen' : 'option'}>
        <button
          type="button"
          className="option-hit"
          onClick={onChoose}
          aria-pressed={chosen ? true : false}
        >
          {picture}
          {caption}
        </button>
        {corner ? <div className="option-corner">{corner}</div> : null}
        {footer}
      </div>
    );
  }

  return (
    <div className={chosen ? 'option option-chosen' : 'option'}>
      <div className="option-hit option-static">
        {picture}
        {caption}
      </div>
      {corner ? <div className="option-corner">{corner}</div> : null}
      {footer}
    </div>
  );
}
