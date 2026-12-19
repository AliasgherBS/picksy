/**
 * Draws the committed sample photographs in `public/demo` (§W20).
 *
 * They are drawn, not photographed, because the repository must not carry
 * someone's picture and must not fetch one at build time. Five single
 * options plus one counter shot that holds four items, which is what the
 * region demo needs.
 */
import { promises as fs } from 'node:fs';
import path from 'node:path';
import { Canvas } from './png.ts';
import type { Rgb } from './png.ts';

const OUT = path.join(process.cwd(), 'public', 'demo');
const W = 640;
const H = 800;

const COUNTER: Rgb = [226, 216, 200];
const COUNTER_DARK: Rgb = [206, 194, 176];

function jora(name: string, cloth: Rgb, trim: Rgb): [string, Buffer] {
  const canvas = new Canvas(W, H, COUNTER);
  canvas.shade(0, 0, W, H, COUNTER, COUNTER_DARK);
  // folded kameez
  canvas.shade(96, 120, W - 192, 420, cloth, [
    Math.round(cloth[0] * 0.82),
    Math.round(cloth[1] * 0.82),
    Math.round(cloth[2] * 0.82),
  ]);
  canvas.weave(96, 120, W - 192, 420, trim, 11);
  // dupatta folded beneath
  canvas.shade(130, 560, W - 260, 150, trim, cloth);
  canvas.weave(130, 560, W - 260, 150, cloth, 7);
  // a shadow line so the two pieces separate
  canvas.rect(96, 540, W - 192, 6, COUNTER_DARK);
  return [name, canvas.toPng()];
}

function counterOfFour(): [string, Buffer] {
  const canvas = new Canvas(W, H, COUNTER);
  canvas.shade(0, 0, W, H, COUNTER, COUNTER_DARK);
  const cloths: Rgb[] = [
    [63, 98, 18],
    [107, 98, 87],
    [30, 64, 110],
    [155, 44, 44],
  ];
  const trims: Rgb[] = [
    [212, 190, 120],
    [232, 225, 214],
    [198, 206, 220],
    [236, 198, 160],
  ];
  cloths.forEach((cloth, index) => {
    const column = index % 2;
    const row = Math.floor(index / 2);
    const x = 48 + column * 288;
    const y = 90 + row * 340;
    canvas.shade(x, y, 256, 300, cloth, [
      Math.round(cloth[0] * 0.78),
      Math.round(cloth[1] * 0.78),
      Math.round(cloth[2] * 0.78),
    ]);
    canvas.weave(x, y, 256, 300, trims[index]!, 10);
    canvas.rect(x, y + 300, 256, 8, COUNTER_DARK);
  });
  return ['counter-of-four.png', canvas.toPng()];
}

const FILES: [string, Buffer][] = [
  jora('option-green.png', [63, 98, 18], [212, 190, 120]),
  jora('option-grey.png', [107, 98, 87], [232, 225, 214]),
  jora('option-blue.png', [30, 64, 110], [198, 206, 220]),
  jora('option-red.png', [155, 44, 44], [236, 198, 160]),
  counterOfFour(),
];

async function main() {
  await fs.mkdir(OUT, { recursive: true });
  for (const [name, bytes] of FILES) {
    await fs.writeFile(path.join(OUT, name), bytes);
    console.log(`wrote public/demo/${name} (${(bytes.length / 1024).toFixed(0)} kB)`);
  }
}

await main();
