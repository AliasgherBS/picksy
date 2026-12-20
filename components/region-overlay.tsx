'use client';

/**
 * Tapping the actual item inside a photograph that holds several (§5.1,
 * §7.2 C3). This is the other half of the original idea: the picker marked
 * them, and here a chooser answers "that one, the second from the left".
 *
 * Every hotspot is a real `<button>` with a 44 px minimum hit area even when
 * the drawn region is smaller than that (§8.9), so a thumb can always land
 * on the right one.
 */
import { useEffect, useRef, useState } from 'react';
import NextImage from 'next/image';
import { Check, X } from './icons';
import { t } from '@/lib/language.ts';
import type { Locale } from '@/lib/language.ts';
import type { Option } from '@/lib/types.ts';

/** §8.9: nothing tappable is ever smaller than this. */
const MIN_HIT_PX = 44;

export function RegionOverlay({
  option,
  index,
  counts,
  chosenRegionId,
  locale = 'en',
  disabled,
  onPick,
  onClose,
}: {
  option: Option;
  index: number;
  /** regionId → votes, so a chooser sees where the room is leaning. */
  counts: Record<string, number>;
  chosenRegionId: string | null;
  locale?: Locale;
  disabled?: boolean;
  onPick: (regionId: string) => void;
  onClose: () => void;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ w: number; h: number } | null>(null);

  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const ratio = (option.width || 4) / (option.height || 5);
    const measure = () => {
      const box = element.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) return;
      const byHeight = box.height * ratio <= box.width;
      setFit(
        byHeight
          ? { w: Math.round(box.height * ratio), h: Math.round(box.height) }
          : { w: Math.round(box.width), h: Math.round(box.width / ratio) },
      );
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [option.width, option.height]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  const label = option.title?.trim() || `Option ${index + 1}`;

  return (
    <div
      className="editor"
      role="dialog"
      aria-modal="true"
      aria-label={`${t('vote.region', locale)} — ${label}`}
    >
      <div className="editor-top">
        <span className="small">{t('vote.region', locale)}</span>
        <button type="button" className="icon-btn" aria-label="Close" onClick={onClose}>
          <X size={20} />
        </button>
      </div>

      <div className="editor-stage" ref={stage}>
        <div
          className="editor-frame"
          style={fit ? { width: fit.w, height: fit.h } : { visibility: 'hidden' }}
        >
          <NextImage
            src={option.url}
            alt={label}
            fill
            sizes="100vw"
            unoptimized={option.url.startsWith('data:')}
            draggable={false}
            priority
          />

          <fieldset className="hotspots" disabled={disabled}>
            <legend className="sr-only">{t('vote.region', locale)}</legend>
            {option.regions.map((region, order) => {
              const chosen = chosenRegionId === region.id;
              const count = counts[region.id] ?? 0;
              const width = fit ? Math.max(MIN_HIT_PX, region.w * fit.w) : 0;
              const height = fit ? Math.max(MIN_HIT_PX, region.h * fit.h) : 0;
              return (
                <button
                  key={region.id}
                  type="button"
                  className={chosen ? 'hotspot hotspot-chosen' : 'hotspot'}
                  aria-pressed={chosen}
                  style={{
                    left: `${(region.x + region.w / 2) * 100}%`,
                    top: `${(region.y + region.h / 2) * 100}%`,
                    width,
                    height,
                  }}
                  onClick={() => onPick(region.id)}
                >
                  <span className="hotspot-number nums">{order + 1}</span>
                  {region.label ? (
                    <span className="hotspot-label">{region.label}</span>
                  ) : null}
                  {count > 0 ? (
                    <span className="hotspot-count nums">{count}</span>
                  ) : null}
                  {chosen ? (
                    <span className="hotspot-tick">
                      <Check size={16} />
                    </span>
                  ) : null}
                </button>
              );
            })}
          </fieldset>
        </div>
      </div>

      <div className="editor-bottom">
        <button type="button" className="btn btn-primary" onClick={onClose}>
          {chosenRegionId ? 'Done' : 'Close'}
        </button>
      </div>
    </div>
  );
}
