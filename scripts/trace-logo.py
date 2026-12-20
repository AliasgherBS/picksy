"""
Vectorise the supplied Picksy logo (DECISIONS.md D58).

Hand-authoring bezier paths from a reference picture did not converge — two
attempts produced a head-shaped blob and a detached horseshoe. So this traces
the artwork itself: classify every pixel as plum, pink or background, follow
the crack boundary of each region, simplify, and fit curves. The result is a
real vector of the real drawing rather than my impression of it.

Run with `npm run logo`. Writes public/brand/picksy-mark.svg and prints the
path data to paste into components/icons.tsx.
"""
import math
import sys
import numpy as np
from PIL import Image
from scipy import ndimage

SRC = sys.argv[1]
OUT = sys.argv[2]

PINK_HEX, PLUM_HEX = '#f4a4be', '#3d0f33'

a = np.asarray(Image.open(SRC).convert('RGB')).astype(int)
R, G, B = a[..., 0], a[..., 1], a[..., 2]
lum = 0.299 * R + 0.587 * G + 0.114 * B

plum = lum < 110
pink = (~plum) & (R - G > 45) & (R > 180)

def clean(mask, min_px=220):
    """Drop specks and fill pinholes left by JPEG ringing. One iteration
       only: two closed over the hanger's thin strokes entirely."""
    mask = ndimage.binary_closing(mask, np.ones((3, 3)), iterations=1)
    mask = ndimage.binary_opening(mask, np.ones((3, 3)), iterations=1)
    lab, n = ndimage.label(mask)
    if n:
        sizes = ndimage.sum(mask, lab, range(1, n + 1))
        keep = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s >= min_px])
        mask = keep
    holes = ndimage.binary_fill_holes(mask) & ~mask
    lab, n = ndimage.label(holes)
    if n:
        sizes = ndimage.sum(holes, lab, range(1, n + 1))
        small = np.isin(lab, [i + 1 for i, s in enumerate(sizes) if s < min_px])
        mask = mask | small
    return mask

plum, pink = clean(plum), clean(pink)

def loops(mask):
    """Follow the cracks between inside and outside pixels into closed rings."""
    m = np.pad(mask, 1)
    h, w = m.shape
    edges = {}
    ys, xs = np.nonzero(m)
    for y, x in zip(ys, xs):
        if not m[y - 1, x]: edges.setdefault((x, y), []).append((x + 1, y))
        if not m[y, x + 1]: edges.setdefault((x + 1, y), []).append((x + 1, y + 1))
        if not m[y + 1, x]: edges.setdefault((x + 1, y + 1), []).append((x, y + 1))
        if not m[y, x - 1]: edges.setdefault((x, y + 1), []).append((x, y))
    rings = []
    while edges:
        start = next(iter(edges))
        ring, cur = [start], start
        while True:
            outs = edges.get(cur)
            if not outs:
                break
            nxt = outs.pop()
            if not outs:
                del edges[cur]
            cur = nxt
            if cur == start:
                break
            ring.append(cur)
        if len(ring) > 12:
            rings.append([(x - 1, y - 1) for x, y in ring])
    return rings

def rdp(pts, eps):
    if len(pts) < 3:
        return pts
    (x1, y1), (x2, y2) = pts[0], pts[-1]
    dx, dy = x2 - x1, y2 - y1
    n = math.hypot(dx, dy) or 1.0
    worst, idx = 0.0, 0
    for i in range(1, len(pts) - 1):
        x, y = pts[i]
        d = abs(dy * x - dx * y + x2 * y1 - y2 * x1) / n
        if d > worst:
            worst, idx = d, i
    if worst <= eps:
        return [pts[0], pts[-1]]
    return rdp(pts[:idx + 1], eps)[:-1] + rdp(pts[idx:], eps)

def curvy(pts, sharp=52.0):
    """Catmull-Rom through the points, but keep hard corners hard."""
    n = len(pts)
    out = [f'M{pts[0][0]:.1f},{pts[0][1]:.1f}']
    for i in range(n):
        p0, p1, p2, p3 = (pts[(i - 1) % n], pts[i], pts[(i + 1) % n], pts[(i + 2) % n])
        def ang(u, v, w):
            a1 = math.atan2(v[1] - u[1], v[0] - u[0])
            a2 = math.atan2(w[1] - v[1], w[0] - v[0])
            return abs((math.degrees(a2 - a1) + 180) % 360 - 180)
        t1 = 0.0 if ang(p0, p1, p2) > sharp else 1 / 6
        t2 = 0.0 if ang(p1, p2, p3) > sharp else 1 / 6
        c1 = (p1[0] + (p2[0] - p0[0]) * t1, p1[1] + (p2[1] - p0[1]) * t1)
        c2 = (p2[0] - (p3[0] - p1[0]) * t2, p2[1] - (p3[1] - p1[1]) * t2)
        out.append(f'C{c1[0]:.1f},{c1[1]:.1f} {c2[0]:.1f},{c2[1]:.1f} {p2[0]:.1f},{p2[1]:.1f}')
    return ' '.join(out) + 'Z'

def rdp_ring(ring, eps):
    """RDP on a closed ring. Feeding it start == end would make the baseline
       zero-length and collapse the whole loop to two points, so split the
       ring at its far side and simplify the two arcs."""
    far = max(range(len(ring)),
              key=lambda i: (ring[i][0] - ring[0][0]) ** 2
                          + (ring[i][1] - ring[0][1]) ** 2)
    first = rdp(ring[:far + 1], eps)
    second = rdp(ring[far:] + [ring[0]], eps)
    return first[:-1] + second[:-1]

def paths(mask, eps=1.4):
    out = []
    for r in loops(mask):
        if len(r) < 40:
            continue
        pts = rdp_ring(r, eps)
        if len(pts) >= 4:
            out.append(curvy(pts))
    return out

plum_d = ' '.join(paths(plum))
pink_d = ' '.join(paths(pink))

# Plum is drawn over pink: it is the outline, the hard shadow, the eye and
# the hanger, all of which sit on top of the flat pink.
ys, xs = np.nonzero(plum | pink)
x0, x1, y0, y1 = xs.min() - 6, xs.max() + 6, ys.min() - 6, ys.max() + 6
vb = f'{x0} {y0} {x1 - x0} {y1 - y0}'

svg = f'''<svg xmlns="http://www.w3.org/2000/svg" viewBox="{vb}" role="img">
  <path fill="{PINK_HEX}" fill-rule="evenodd" d="{pink_d}"/>
  <path fill="{PLUM_HEX}" fill-rule="evenodd" d="{plum_d}"/>
</svg>
'''
open(OUT, 'w', encoding='utf-8', newline='\n').write(svg)

# The same two paths as a module, so the React mark and the favicon cannot
# drift apart. Generated: edit the tracer, not this file.
ts = f"""/* Generated by `npm run logo` from the supplied artwork. Do not edit. */
export const MARK_VIEWBOX = '{vb}';
export const MARK_PINK = '{pink_d}';
export const MARK_PLUM = '{plum_d}';
"""
open('components/mark.ts', 'w', encoding='utf-8', newline='\n').write(ts)
print(f'viewBox {vb}  plum {len(plum_d)}B  pink {len(pink_d)}B  total {len(svg)}B')
