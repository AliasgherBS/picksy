/**
 * The sample session's artwork (DECISIONS.md D56).
 *
 * Two problems with what was here before. Photographs of real people in
 * real clothes made the demo look like a different product bolted onto
 * this one, and put strangers' faces on a page about choosing between
 * things. And every single example was an outfit, which quietly told the
 * reader this was a clothes app.
 *
 * So: flat silhouettes, no faces, and ordinary objects anyone recognises
 * at a glance — a chair, a lamp, a cushion, a pot. The thing being chosen
 * does not matter, which is the whole point of the product.
 *
 * Run with `npm run art`. SVG is the right format for flat shapes: a few
 * hundred bytes each, crisp at any size.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const OUT = join(process.cwd(), 'public', 'demo');

const INK = '#0a3323';
const CREAM = '#fdfaef';

const MOSS = '#6f854a';
const ROSE = '#b4645a';
const DEEP = '#0f4c5c';
const CLAY = '#c9885e';

/** A kurta on a hanger, seen head on. The demo's subject: clothes are the
    scene everyone recognises, and the use-case tiles carry the rest. */
function garment(cloth: string, trim: string): string {
  const body = [
    'M150,250', 'L104,286 L90,414 L132,426',
    'L118,674 L282,674', 'L268,426 L310,414 L296,286',
    'L250,250', 'Q200,302 150,250 Z',
  ].join(' ');
  return `    <path d="M200,222 C200,198 180,194 180,178" fill="none" stroke="${INK}"
      stroke-width="7" stroke-linecap="round" opacity="0.45"/>
    <path d="M146,252 L200,218 L254,252" fill="none" stroke="${INK}"
      stroke-width="8" stroke-linejoin="round" opacity="0.45"/>
    <path d="${body}" fill="${cloth}"/>
    <path d="M108,586 L292,586" stroke="${trim}" stroke-width="16"
      stroke-linecap="round" opacity="0.85"/>
    <path d="M104,642 L296,642" stroke="${trim}" stroke-width="9"
      stroke-linecap="round" opacity="0.6"/>
    <path d="M200,302 L200,470" stroke="${trim}" stroke-width="7"
      stroke-linecap="round" opacity="0.5"/>`;
}

/** An armchair, seen head on. */
function armchair(cloth: string, trim: string): string {
  return `    <path d="M96,250 h208 a30,30 0 0 1 30,30 v96 h-268 v-96 a30,30 0 0 1 30,-30 z"
      fill="${cloth}"/>
    <path d="M60,300 h36 v110 h-36 a18,18 0 0 1 -18,-18 v-74 a18,18 0 0 1 18,-18 z"
      fill="${trim}"/>
    <path d="M304,300 h36 a18,18 0 0 1 18,18 v74 a18,18 0 0 1 -18,18 h-36 z"
      fill="${trim}"/>
    <path d="M96,376 h208 v38 h-208 z" fill="${trim}" opacity="0.55"/>
    <path d="M74,414 v34 M326,414 v34" stroke="${INK}" stroke-width="12"
      stroke-linecap="round" opacity="0.75"/>`;
}

/** A table lamp. */
function lamp(cloth: string, trim: string): string {
  return `    <path d="M136,250 h128 l34,112 h-196 z" fill="${cloth}"/>
    <path d="M200,362 v96" stroke="${trim}" stroke-width="16"
      stroke-linecap="round"/>
    <ellipse cx="200" cy="466" rx="74" ry="18" fill="${trim}"/>`;
}

/** A round pot. */
function pot(cloth: string, trim: string): string {
  return `    <path d="M200,246 c-78,0 -112,56 -112,116 c0,62 50,110 112,110
      c62,0 112,-48 112,-110 c0,-60 -34,-116 -112,-116 z" fill="${cloth}"/>
    <path d="M152,250 h96" stroke="${trim}" stroke-width="18"
      stroke-linecap="round"/>
    <path d="M110,392 h180" stroke="${trim}" stroke-width="10"
      stroke-linecap="round" opacity="0.7"/>`;
}

type Draw = (cloth: string, trim: string) => string;

const W = 400;
const H = 370;

/* Every drawing above is authored inside a 400 × 640 box whose content sits
   around (200, 358). Placing one means moving that point where we want it. */
const ART_CX = 200;
const ART_CY = 446;

function place(draw: Draw, cloth: string, trim: string, cx: number, cy: number, scale: number): string {
  const x = cx - ART_CX * scale;
  const y = cy - ART_CY * scale;
  return `  <g transform="translate(${x} ${y}) scale(${scale})">
${draw(cloth, trim)}
  </g>`;
}

function page(inner: string): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${H}" width="${W}" height="${H}" role="img">
  <rect width="${W}" height="${H}" fill="${CREAM}"/>
${inner}
</svg>
`;
}

/** One object, centred, filling its card. */
function single(name: string, draw: Draw, cloth: string, trim: string): [string, string] {
  return [name, page(place(draw, cloth, trim, 200, 205, 0.58))];
}

/**
 * Four different things in one frame. This is the photograph someone
 * actually sends — a whole shelf, not one item at a time — and it is the
 * reason the region feature exists. The four regions in lib/demo.ts are
 * boxed over these four, so the numbers there and the geometry here have
 * to be changed together.
 */
function rackOfFour(): [string, string] {
  const cells: [Draw, string, string][] = [
    [garment, MOSS, '#0a3323'],
    [garment, ROSE, '#7d4038'],
    [garment, CLAY, '#8a5733'],
    [garment, DEEP, '#d3968c'],
  ];
  const grid = cells
    .map(([draw, cloth, trim], index) =>
      place(
        draw,
        cloth,
        trim,
        50 + index * 100,
        233,
        0.43,
      ),
    )
    .join('\n');

  const rail = `  <path d="M16,118 h368" stroke="${INK}"
    stroke-width="8" stroke-linecap="round" opacity="0.3"/>`;
  return ['rack-of-four', page(`${rail}\n${grid}`)];
}

const FILES: [string, string][] = [
  rackOfFour(),
  single('green-jora', garment, MOSS, '#0a3323'),
  single('red-kurti', garment, ROSE, '#7d4038'),
  single('armchair-green', armchair, MOSS, '#0a3323'),
  single('lamp-clay', lamp, CLAY, '#8a5733'),
  single('pot-deep', pot, DEEP, '#d3968c'),
];

mkdirSync(OUT, { recursive: true });
for (const [name, svg] of FILES) {
  writeFileSync(join(OUT, `${name}.svg`), svg, 'utf8');
  console.log(`wrote public/demo/${name}.svg`);
}
