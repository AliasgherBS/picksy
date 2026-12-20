'use client';

/**
 * Marking the separate items inside one photograph (§5.1, §7.1 P7).
 *
 * This is the piece nobody else has built, so it is built for a thumb first:
 * the image fills the viewport with a 16 px inset, a tap places a numbered
 * pin, a drag draws a box, and the only chrome is an undo and a Done pill.
 *
 * Coordinates are normalised 0..1 against the *image*, origin top-left, so a
 * region survives every screen the photo is ever rendered at.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import NextImage from 'next/image';
import { ChevronLeft, Check, Sparkle, Spinner, X } from './icons';
import { newRegionId } from '@/lib/ids.ts';
import type { Region } from '@/lib/types.ts';

/** A tap, rather than a drag, becomes a box this size around the point. */
const PIN_W = 0.2;
const PIN_H = 0.16;
/** Below this, a pointer gesture is a tap and not a drag. */
const DRAG_THRESHOLD_PX = 10;
/** §9.3 keeps regions small and countable. */
export const MAX_REGIONS = 8;

type Box = { x: number; y: number; w: number; h: number };

function clamp01(value: number): number {
  return Math.min(1, Math.max(0, value));
}

/** Left-to-right, top-to-bottom, inside the image, whichever way it was drawn. */
function normalise(box: Box): Box {
  const x = clamp01(Math.min(box.x, box.x + box.w));
  const y = clamp01(Math.min(box.y, box.y + box.h));
  return {
    x,
    y,
    w: Math.min(clamp01(Math.abs(box.w)), 1 - x),
    h: Math.min(clamp01(Math.abs(box.h)), 1 - y),
  };
}

export function RegionEditor({
  url,
  width,
  height,
  regions,
  suggestions,
  suggesting,
  onSuggest,
  onChange,
  onDone,
  optionLabel,
}: {
  url: string;
  /** Natural size, so the frame can take the photograph's own aspect ratio. */
  width: number;
  height: number;
  regions: Region[];
  /** Dashed, unconfirmed boxes from the model (§W17). */
  suggestions?: Region[];
  suggesting?: boolean;
  onSuggest?: () => void;
  onChange: (regions: Region[]) => void;
  onDone: () => void;
  optionLabel: string;
}) {
  const stage = useRef<HTMLDivElement>(null);
  const frame = useRef<HTMLDivElement>(null);
  const [fit, setFit] = useState<{ w: number; h: number } | null>(null);
  const [drawing, setDrawing] = useState<Box | null>(null);
  const start = useRef<{ x: number; y: number; px: number; py: number } | null>(null);
  const [hintGone, setHintGone] = useState(regions.length > 0);
  /**
   * Suggestions the picker has waved away. A bad box must not sit on top of
   * the photograph refusing to let them draw their own (§W17).
   */
  const [dismissed, setDismissed] = useState<string[]>([]);

  /**
   * Size the frame to the photograph rather than letting CSS letterbox it.
   * Frame coordinates are then image coordinates exactly, which is what makes
   * a region mean the same thing on a 360 px phone and a 1440 px laptop.
   */
  useEffect(() => {
    const element = stage.current;
    if (!element) return;
    const ratio = (width || 4) / (height || 5);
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
  }, [width, height]);

  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onDone();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onDone]);

  /**
   * Frame coordinates are image coordinates: the frame is sized to the
   * photograph's own aspect ratio, so there is no letterboxing to correct for
   * and a region means the same thing on every screen.
   */
  const pointToImage = useCallback((clientX: number, clientY: number) => {
    const box = frame.current?.getBoundingClientRect();
    if (!box || box.width === 0 || box.height === 0) return null;
    return {
      x: clamp01((clientX - box.left) / box.width),
      y: clamp01((clientY - box.top) / box.height),
    };
  }, []);

  const add = useCallback(
    (box: Box, source: Region['source'] = 'picker', label: string | null = null) => {
      if (regions.length >= MAX_REGIONS) return;
      const shaped = normalise(box);
      // A box with no area is a mis-tap, not a region.
      if (shaped.w < 0.02 || shaped.h < 0.02) return;
      onChange([
        ...regions,
        { id: newRegionId(), label, source, ...shaped },
      ]);
      setHintGone(true);
    },
    [onChange, regions],
  );

  const onPointerDown = (event: React.PointerEvent) => {
    if (regions.length >= MAX_REGIONS) return;
    const point = pointToImage(event.clientX, event.clientY);
    if (!point) return;
    (event.target as Element).setPointerCapture?.(event.pointerId);
    start.current = { ...point, px: event.clientX, py: event.clientY };
    setDrawing(null);
  };

  const onPointerMove = (event: React.PointerEvent) => {
    const from = start.current;
    if (!from) return;
    const moved =
      Math.abs(event.clientX - from.px) + Math.abs(event.clientY - from.py);
    if (moved < DRAG_THRESHOLD_PX) return;
    const point = pointToImage(event.clientX, event.clientY);
    if (!point) return;
    setDrawing({ x: from.x, y: from.y, w: point.x - from.x, h: point.y - from.y });
  };

  const onPointerUp = (event: React.PointerEvent) => {
    const from = start.current;
    start.current = null;
    if (!from) return;
    const moved =
      Math.abs(event.clientX - from.px) + Math.abs(event.clientY - from.py);

    if (moved < DRAG_THRESHOLD_PX) {
      // A tap: a box of a sensible size around the point.
      add({
        x: from.x - PIN_W / 2,
        y: from.y - PIN_H / 2,
        w: PIN_W,
        h: PIN_H,
      });
    } else if (drawing) {
      add(drawing);
    }
    setDrawing(null);
  };

  const undo = () => {
    onChange(regions.slice(0, -1));
  };

  const remove = (id: string) => {
    onChange(regions.filter((region) => region.id !== id));
  };

  const confirm = (suggestion: Region) => {
    add({ x: suggestion.x, y: suggestion.y, w: suggestion.w, h: suggestion.h }, 'ai', suggestion.label);
  };

  const unconfirmed = (suggestions ?? []).filter(
    (one) =>
      !dismissed.includes(one.id) &&
      !regions.some(
        (region) =>
          Math.abs(region.x - one.x) < 0.04 && Math.abs(region.y - one.y) < 0.04,
      ),
  );

  return (
    <div className="editor" role="dialog" aria-modal="true" aria-label={`Mark the items in ${optionLabel}`}>
      <div className="editor-top">
        <button type="button" className="btn btn-quiet" onClick={onDone}>
          <ChevronLeft size={18} /> Back
        </button>
        <span className="small muted nums">
          {regions.length} / {MAX_REGIONS}
        </span>
      </div>

      <div className="editor-stage" ref={stage}>
      <div
        className="editor-frame"
        style={fit ? { width: fit.w, height: fit.h } : { visibility: 'hidden' }}
        ref={frame}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={() => {
          start.current = null;
          setDrawing(null);
        }}
      >
        <NextImage
          src={url}
          alt={optionLabel}
          fill
          sizes="100vw"
          unoptimized={url.startsWith('data:')}
          draggable={false}
          priority
        />

        {unconfirmed.map((one, index) => (
          <div
            key={one.id ?? index}
            className="region region-suggested"
            style={{
              left: `${one.x * 100}%`,
              top: `${one.y * 100}%`,
              width: `${one.w * 100}%`,
              height: `${one.h * 100}%`,
            }}
          >
            <button
              type="button"
              className="region-suggest-take"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                confirm(one);
              }}
              aria-label={`Use the suggested box${one.label ? ` for ${one.label}` : ''}`}
            >
              <span className="region-suggest-tick">
                <Check size={16} />
              </span>
            </button>
            <button
              type="button"
              className="region-remove region-suggest-drop"
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                setDismissed((before) => [...before, one.id]);
              }}
              aria-label={`Dismiss the suggested box${one.label ? ` for ${one.label}` : ''}`}
            >
              <X size={14} />
            </button>
          </div>
        ))}

        {regions.map((region, index) => (
          <div
            key={region.id}
            className="region region-placed"
            style={{
              left: `${region.x * 100}%`,
              top: `${region.y * 100}%`,
              width: `${region.w * 100}%`,
              height: `${region.h * 100}%`,
            }}
          >
            <span className="region-number nums">{index + 1}</span>
            <button
              type="button"
              className="region-remove"
              aria-label={`Remove mark ${index + 1}`}
              onPointerDown={(event) => event.stopPropagation()}
              onClick={(event) => {
                event.stopPropagation();
                remove(region.id);
              }}
            >
              <X size={14} />
            </button>
          </div>
        ))}

        {drawing ? (
          <div
            className="region region-drawing"
            style={{
              left: `${normalise(drawing).x * 100}%`,
              top: `${normalise(drawing).y * 100}%`,
              width: `${normalise(drawing).w * 100}%`,
              height: `${normalise(drawing).h * 100}%`,
            }}
          />
        ) : null}

        {!hintGone ? (
          <p className="editor-hint">Tap each item. Or drag a box around one.</p>
        ) : null}
      </div>
      </div>

      <div className="editor-bottom">
        {onSuggest ? (
          <button
            type="button"
            className="btn"
            onClick={onSuggest}
            disabled={suggesting}
          >
            {suggesting ? <Spinner size={18} /> : <Sparkle size={18} />}
            {unconfirmed.length > 0 ? 'Suggest again' : 'Find them for me'}
          </button>
        ) : null}
        <button
          type="button"
          className="btn"
          onClick={undo}
          disabled={regions.length === 0}
        >
          Undo
        </button>
        <button type="button" className="btn btn-primary" onClick={onDone}>
          Done
        </button>
      </div>
    </div>
  );
}
