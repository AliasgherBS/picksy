'use client';

/**
 * Visibility-aware polling (§9.7). Browser only.
 *
 * Decision recorded in the plan and not revisited: poll, do not socket. Two
 * seconds is indistinguishable from live at human speed, survives a flaky
 * mobile network with no reconnection logic, and cannot leak a hanging
 * function. The ETag makes an unchanged poll a 304 and therefore nearly free.
 *
 *  - 2000 ms while something is changing;
 *  - 6000 ms after two minutes with no change;
 *  - nothing at all while the tab is hidden;
 *  - an immediate fetch the moment it comes back.
 */
import { useCallback, useEffect, useRef, useState } from 'react';

export const FAST_MS = 2000;
export const SLOW_MS = 6000;
export const QUIET_BEFORE_SLOW_MS = 2 * 60 * 1000;

export type PollState<T> = {
  data: T;
  /** Increments on every change, so a view can flash what moved. */
  revision: number;
  stopped: boolean;
  /** Push a value the caller already has, e.g. its own vote response. */
  set: (value: T) => void;
};

export function usePoll<T>(
  url: string,
  initial: T,
  options: { enabled?: boolean } = {},
): PollState<T> {
  const enabled = options.enabled !== false;
  const [data, setData] = useState<T>(initial);
  const [revision, setRevision] = useState(0);
  const [stopped, setStopped] = useState(false);

  const etag = useRef<string | null>(null);
  // Set on mount, not during render: Date.now() in a render body is impure.
  const lastChange = useRef(0);
  const timer = useRef<number | null>(null);
  const alive = useRef(true);

  useEffect(() => {
    if (!enabled) return;
    alive.current = true;
    if (lastChange.current === 0) lastChange.current = Date.now();

    const clear = () => {
      if (timer.current !== null) window.clearTimeout(timer.current);
      timer.current = null;
    };

    const schedule = () => {
      clear();
      if (!alive.current || document.hidden) return;
      const quiet = Date.now() - lastChange.current > QUIET_BEFORE_SLOW_MS;
      timer.current = window.setTimeout(tick, quiet ? SLOW_MS : FAST_MS);
    };

    const tick = async () => {
      if (!alive.current || document.hidden) return;
      try {
        const response = await fetch(url, {
          headers: etag.current ? { 'if-none-match': etag.current } : undefined,
          cache: 'no-store',
        });
        if (response.status === 304) {
          // Unchanged. Nothing to do and nothing to re-render.
        } else if (response.ok) {
          etag.current = response.headers.get('etag');
          const next = (await response.json()) as T;
          if (!alive.current) return;
          setData(next);
          setRevision((n) => n + 1);
          lastChange.current = Date.now();
        } else if (response.status === 404 || response.status === 410) {
          setStopped(true);
          return;
        }
      } catch {
        // A dropped mobile connection is the normal case, not an error.
      }
      schedule();
    };

    const onVisibility = () => {
      if (document.hidden) clear();
      else void tick();
    };

    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('focus', onVisibility);
    schedule();

    return () => {
      alive.current = false;
      clear();
      document.removeEventListener('visibilitychange', onVisibility);
      window.removeEventListener('focus', onVisibility);
    };
  }, [url, enabled]);

  const set = useCallback((value: T) => {
    // The held ETag described the server's last answer, not this one, so drop
    // it: the next poll must come back with a body.
    etag.current = null;
    lastChange.current = Date.now();
    setData(value);
    setRevision((n) => n + 1);
  }, []);

  return { data, revision, stopped, set };
}
