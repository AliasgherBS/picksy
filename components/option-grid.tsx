'use client';

/**
 * The count-aware responsive grid (§8.2). Cards, not tiles: a card gives each
 * option a stable footprint, a fixed 4:5 image and a large unambiguous tap
 * target, and degrades from six options to two without reflowing into
 * something ugly.
 *
 * The column rules live in `globals.css` keyed off `data-count`, because the
 * §8.2 table is exhaustive and an auto-fit rule alone gets four of its twelve
 * cells wrong.
 */
import type { ReactNode } from 'react';

export function OptionGrid({
  count,
  children,
  className,
}: {
  count: number;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={className ? `options ${className}` : 'options'}
      data-count={Math.min(6, Math.max(1, count))}
    >
      {children}
    </div>
  );
}
