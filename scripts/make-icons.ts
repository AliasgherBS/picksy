/**
 * Draw `app/apple-icon.png` (180×180) from the same geometry as
 * `app/icon.svg` (§8.8), and commit the result.
 *
 *   npm run make:icons
 *
 * There is no SVG rasteriser in this repository and §2 of the plan rules out
 * a dependency that only saves keystrokes, so the mark is drawn by sampling
 * its geometry at 4× and averaging down. The shapes are the ones in the SVG,
 * scaled from its 32×32 viewBox.
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { encodePng } from './png.ts';

const SIZE = 180;
const SS = 4; // supersampling
const SCALE = SIZE / 32;

const ACCENT: [number, number, number] = [0xc2, 0x41, 0x0c];
const WHITE: [number, number, number] = [0xff, 0xff, 0xff];
/** Outside the rounded square: Apple masks it anyway, but white is tidier. */
const OUTSIDE: [number, number, number] = [0xfb, 0xf8, 0xf3];

/** The arrow of the SVG's first path, in viewBox units. */
const ARROW: [number, number][] = [
  [12.5, 8.5],
  [22, 16.2],
  [17.9, 17.0],
  [20.0, 21.6],
  [17.5, 22.7],
  [15.4, 18.1],
  [12.4, 21.0],
];

/** The two motion ticks, as thick line segments in viewBox units. */
const TICKS: [number, number, number, number][] = [
  [9.2, 7.1, 7.8, 5.7],
  [7.4, 11.3, 5.5, 11.8],
];
const TICK_HALF = 1.75 / 2;

function insideRoundedSquare(x: number, y: number, r: number): boolean {
  if (x < 0 || y < 0 || x > 32 || y > 32) return false;
  const cx = Math.min(Math.max(x, r), 32 - r);
  const cy = Math.min(Math.max(y, r), 32 - r);
  const dx = x - cx;
  const dy = y - cy;
  return dx * dx + dy * dy <= r * r;
}

function insidePolygon(x: number, y: number, points: [number, number][]): boolean {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i, i += 1) {
    const [xi, yi] = points[i]!;
    const [xj, yj] = points[j]!;
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) {
      inside = !inside;
    }
  }
  return inside;
}

function nearSegment(
  x: number,
  y: number,
  [x1, y1, x2, y2]: [number, number, number, number],
  half: number,
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const length = dx * dx + dy * dy;
  const t = length === 0 ? 0 : Math.min(1, Math.max(0, ((x - x1) * dx + (y - y1) * dy) / length));
  const px = x1 + t * dx - x;
  const py = y1 + t * dy - y;
  // Round caps, as in the SVG.
  return px * px + py * py <= half * half;
}

function colourAt(x: number, y: number): [number, number, number] {
  if (!insideRoundedSquare(x, y, 8)) return OUTSIDE;
  if (insidePolygon(x, y, ARROW)) return WHITE;
  for (const tick of TICKS) {
    // The ticks are drawn at 80% opacity over the accent.
    if (nearSegment(x, y, tick, TICK_HALF)) {
      return [
        Math.round(ACCENT[0] * 0.2 + 255 * 0.8),
        Math.round(ACCENT[1] * 0.2 + 255 * 0.8),
        Math.round(ACCENT[2] * 0.2 + 255 * 0.8),
      ];
    }
  }
  return ACCENT;
}

const pixels = new Uint8Array(SIZE * SIZE * 3);
for (let py = 0; py < SIZE; py += 1) {
  for (let px = 0; px < SIZE; px += 1) {
    let r = 0;
    let g = 0;
    let b = 0;
    for (let sy = 0; sy < SS; sy += 1) {
      for (let sx = 0; sx < SS; sx += 1) {
        const x = (px + (sx + 0.5) / SS) / SCALE;
        const y = (py + (sy + 0.5) / SS) / SCALE;
        const [cr, cg, cb] = colourAt(x, y);
        r += cr;
        g += cg;
        b += cb;
      }
    }
    const samples = SS * SS;
    const offset = (py * SIZE + px) * 3;
    pixels[offset] = Math.round(r / samples);
    pixels[offset + 1] = Math.round(g / samples);
    pixels[offset + 2] = Math.round(b / samples);
  }
}

const out = join(process.cwd(), 'app', 'apple-icon.png');
writeFileSync(out, encodePng(SIZE, SIZE, pixels));
console.log(`wrote ${out} (${SIZE}x${SIZE})`);
