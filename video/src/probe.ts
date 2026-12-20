import { chromium } from 'playwright-core';
const SITE = process.env.PICKSY_SITE ?? 'https://picksy-amber.vercel.app';
const b = await chromium.launch({
  executablePath: 'C:/Program Files/Google/Chrome/Application/chrome.exe',
  headless: true,
});
const p = await b.newPage({ viewport: { width: 460, height: 940 }, deviceScaleFactor: 1 });
await p.goto(`${SITE}${process.argv[2] ?? '/new'}`, { waitUntil: 'networkidle' });
await p.waitForTimeout(1500);
console.log(await p.evaluate(() => {
  const bits: string[] = [];
  document.querySelectorAll('input,textarea,button,[role=button],label').forEach((el) => {
    const e = el as HTMLElement;
    const t = e.tagName.toLowerCase();
    const attrs = ['type', 'multiple', 'accept', 'name', 'placeholder', 'aria-label', 'class']
      .map((a) => (e.getAttribute(a) ? `${a}="${e.getAttribute(a)!.slice(0, 50)}"` : ''))
      .filter(Boolean).join(' ');
    bits.push(`${t} ${attrs} :: ${(e.textContent ?? '').trim().slice(0, 48)}`);
  });
  return bits.join('\n');
}));
await b.close();
