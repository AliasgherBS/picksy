import { chromium } from 'playwright-core';
const SITE = 'https://picksy-amber.vercel.app';
const b = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
const p = await b.newPage({ viewport: { width: 460, height: 940 }, deviceScaleFactor: 1 });
await p.goto(`${SITE}/new`, { waitUntil: 'networkidle' });
await p.waitForTimeout(1200);
const files = ['rack-of-four', 'green-jora', 'red-kurti'].map(
  (n) => `shots/_upload/${n}.png`,
);
for (const f of files) {
  await p.locator('input[type=file]').nth(1).setInputFiles(f);
  await p.waitForTimeout(4500);
}
await p.screenshot({ path: 'shots/_probe.png', fullPage: true });
console.log(await p.evaluate(() => {
  const out: string[] = [];
  document.querySelectorAll('button,input,textarea').forEach((el) => {
    const e = el as HTMLElement;
    out.push(`${e.tagName.toLowerCase()} .${e.className.toString().slice(0,40)} [${e.getAttribute('placeholder') ?? ''}] :: ${(e.textContent ?? '').trim().slice(0,44)}`);
  });
  return out.join('\n');
}));
await b.close();
