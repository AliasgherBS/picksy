/* The hero, framed the way the owner cropped it: header, eyebrow, headline
   and the paragraph filling the frame, rather than a wide desktop view. */
import { chromium } from 'playwright-core';
const b = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
const p = await b.newPage({ viewport: { width: 880, height: 690 }, deviceScaleFactor: 2 });
await p.goto('https://picksy-amber.vercel.app/', { waitUntil: 'networkidle' });
await p.waitForTimeout(2200);
await p.screenshot({ path: 'shots/hero.png' });
await b.close();
console.log('hero re-shot at 880x690 @2x');
