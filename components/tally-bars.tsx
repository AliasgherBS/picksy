'use client';

/**
 * The live bar under one option (§8.3). Tabular numbers so a bar does not
 * jitter as counts change; a one-frame highlight when the number moves, and
 * nothing more (§8.6).
 */
import { useEffect, useRef, useState } from 'react';

export function TallyBar({
  count,
  most,
  leading,
  chosen,
  label,
}: {
  count: number;
  /** The largest count in the session, so bars share a scale. */
  most: number;
  leading?: boolean;
  chosen?: boolean;
  label?: string;
}) {
  const [flash, setFlash] = useState(false);
  const previous = useRef(count);

  useEffect(() => {
    if (previous.current === count) return;
    previous.current = count;
    setFlash(true);
    const timer = window.setTimeout(() => setFlash(false), 420);
    return () => window.clearTimeout(timer);
  }, [count]);

  const width = most > 0 ? Math.round((count / most) * 100) : 0;

  return (
    <div className={flash ? 'tally tally-flash' : 'tally'}>
      <div
        className="tally-bar"
        role="meter"
        aria-valuenow={count}
        aria-valuemin={0}
        aria-valuemax={most}
        aria-label={label}
      >
        <span
          className={
            chosen
              ? 'tally-fill tally-fill-chosen'
              : leading
                ? 'tally-fill tally-fill-leading'
                : 'tally-fill'
          }
          style={{ width: `${width}%` }}
        />
      </div>
      <span className="tally-count nums">{count}</span>
    </div>
  );
}

/** The whole strip, for the owner's docked results view. */
export function TallyStrip({
  entries,
  total,
}: {
  entries: { id: string; label: string; count: number; leading: boolean }[];
  total: number;
}) {
  const most = Math.max(1, ...entries.map((entry) => entry.count));
  return (
    <div className="strip">
      <ul className="strip-rows">
        {entries.map((entry) => (
          <li key={entry.id} className="strip-row">
            <span className="strip-label">{entry.label}</span>
            <TallyBar
              count={entry.count}
              most={most}
              leading={entry.leading}
              label={entry.label}
            />
          </li>
        ))}
      </ul>
      <p className="tiny muted nums">
        {total} {total === 1 ? 'pick' : 'picks'}
      </p>
    </div>
  );
}
