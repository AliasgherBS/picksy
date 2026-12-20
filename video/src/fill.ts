/* The four shots the end-to-end run did not reach, taken from the live demo
   session instead. Still the real product, just an older session. */
import { chromium } from 'playwright-core';
const SITE = 'https://picksy-amber.vercel.app';
const b = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
const p = await b.newPage({ viewport: { width: 460, height: 940 }, deviceScaleFactor: 2 });
const go = async (url: string) => {
  await p.goto(url, { waitUntil: 'networkidle' });
  await p.waitForTimeout(1800);
};
await go(`${SITE}/s/mehndi-picksydemo`);
await p.screenshot({ path: 'shots/tally.png' });
try {
  await p.locator('.orow, .option').first().click();
  await p.waitForTimeout(1500);
  await p.screenshot({ path: 'shots/vote-region.png' });
  await p.locator('input[type=text]').first().fill('Sara');
  await p.waitForTimeout(600);
  await p.screenshot({ path: 'shots/vote-reason.png' });
} catch (e) { console.log('interaction:', (e as Error).message.split('\n')[0]); }
await go(`${SITE}/s/mehndi-picksydemo/result`);
await p.screenshot({ path: 'shots/verdict.png' });
await b.close();
console.log('filled');
