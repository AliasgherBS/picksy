/**
 * The subtitle band, one 1920x240 PNG per beat, rendered in Chrome so it
 * uses the product's own typefaces and colours rather than ffmpeg's
 * drawtext. The film has to read with the sound off, so this band carries
 * every word that is spoken.
 */
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { BEATS } from './beats.ts';

const OUT = join(process.cwd(), 'shots', 'bands');
mkdirSync(OUT, { recursive: true });

const CHROME = process.env.CHROME_PATH ??
  'C:/Program Files/Google/Chrome/Application/chrome.exe';

const html = (label: string, line: string, aside: string) => `<!doctype html>
<html><head><meta charset="utf-8">
<link rel="stylesheet" href="https://picksy-amber.vercel.app/_next/static/css/app.css">
<style>
  @import url('https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Hanken+Grotesk:wght@400;500&family=Space+Mono:wght@700&display=swap');
  html,body{margin:0;width:1920px;height:260px;background:transparent}
  .band{box-sizing:border-box;width:1920px;height:260px;padding:34px 96px;
    background:linear-gradient(180deg,#0a3323f2,#0a3323);
    display:flex;flex-direction:column;justify-content:center;gap:12px}
  .label{font:700 20px 'Space Mono',monospace;letter-spacing:.18em;
    text-transform:uppercase;color:#d3968c}
  .line{font:400 58px 'Instrument Serif',Georgia,serif;color:#fdfaef;
    line-height:1.08;letter-spacing:-.01em}
  .aside{font:400 26px 'Hanken Grotesk',system-ui,sans-serif;color:#9fb49c}
</style></head>
<body><div class="band">
  <div class="label">${label}</div>
  <div class="line">${line}</div>
  ${aside ? `<div class="aside">${aside}</div>` : ''}
</div></body></html>`;

const browser = await chromium.launch({ executablePath: CHROME, headless: true });
const page = await browser.newPage({
  viewport: { width: 1920, height: 260 },
  deviceScaleFactor: 1,
});
for (const [i, beat] of BEATS.entries()) {
  await page.setContent(html(beat.label, beat.line, beat.aside ?? ''), {
    waitUntil: 'networkidle',
  });
  await page.waitForTimeout(500);
  const name = `band-${String(i + 1).padStart(2, '0')}.png`;
  await page.screenshot({ path: join(OUT, name), omitBackground: true });
  console.log(`  ${name}  ${beat.line.slice(0, 44)}`);
}
await browser.close();
console.log(`${BEATS.length} bands`);
