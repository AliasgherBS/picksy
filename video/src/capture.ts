/**
 * The film's stills, taken by driving the deployed site in headless Chrome.
 *
 * Nothing here is mocked or redrawn. It opens picksy, starts a real session,
 * uploads real photos, marks real regions, shares the real link, votes on it
 * from a second browser context as a different person, and closes it. The
 * film is a recording of the product working.
 *
 * Run with `npm run shots`. Writes shots/<name>.png.
 */
import { chromium, type Browser, type Page } from 'playwright-core';
import { mkdirSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const SITE = process.env.PICKSY_SITE ?? 'https://picksy-amber.vercel.app';
const CHROME =
  process.env.CHROME_PATH ??
  'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SHOTS = join(process.cwd(), 'shots');
const TMP = join(process.cwd(), 'shots', '_upload');

mkdirSync(SHOTS, { recursive: true });
mkdirSync(TMP, { recursive: true });

const done: string[] = [];
const missed: string[] = [];

async function shoot(page: Page, name: string) {
  await page.waitForTimeout(700);
  await page.screenshot({ path: join(SHOTS, `${name}.png`) });
  done.push(name);
  console.log(`  shot ${name}`);
}

/** Try a step; a failure costs that shot, not the whole run. */
async function step(name: string, fn: () => Promise<void>) {
  try {
    await fn();
  } catch (error) {
    missed.push(`${name}: ${(error as Error).message.split('\n')[0]}`);
    console.log(`  MISSED ${name}`);
  }
}

/**
 * The upload input only takes real raster images, and the demo art is SVG,
 * so rasterise it here rather than keeping a second copy of every drawing.
 */
async function rasterise(browser: Browser, names: string[]) {
  const page = await browser.newPage({
    viewport: { width: 400, height: 370 },
    deviceScaleFactor: 2,
  });
  const files: string[] = [];
  for (const name of names) {
    const out = join(TMP, `${name}.png`);
    if (!existsSync(out)) {
      await page.goto(`${SITE}/demo/${name}.svg`, { waitUntil: 'load' });
      await page.waitForTimeout(400);
      await page.screenshot({ path: out });
    }
    files.push(out);
  }
  await page.close();
  console.log(`rasterised ${files.length} photos`);
  return files;
}

const PHONE = { viewport: { width: 460, height: 940 }, deviceScaleFactor: 2 };
const DESK = { viewport: { width: 1340, height: 860 }, deviceScaleFactor: 2 };

async function main() {
  const browser = await chromium.launch({ executablePath: CHROME, headless: true });
  const photos = await rasterise(browser, ['rack-of-four', 'green-jora', 'red-kurti']);

  // --- the pitch, wide ----------------------------------------------------
  const wide = await browser.newPage(DESK);
  await wide.goto(SITE, { waitUntil: 'networkidle' });
  await wide.waitForTimeout(1200);
  await step('hero', async () => shoot(wide, 'hero'));
  await step('chaos', async () => {
    await wide.locator('.contrast, .panel-chaos').first().scrollIntoViewIfNeeded();
    await wide.waitForTimeout(900);
    await shoot(wide, 'chaos');
  });
  await step('uses', async () => {
    await wide.locator('.use-grid').first().scrollIntoViewIfNeeded();
    await wide.waitForTimeout(900);
    await shoot(wide, 'uses');
  });
  await wide.close();

  // --- making one, on a phone --------------------------------------------
  const maker = await browser.newPage(PHONE);
  await maker.goto(`${SITE}/new`, { waitUntil: 'networkidle' });
  await maker.waitForTimeout(1200);
  await step('compose-empty', async () => shoot(maker, 'compose-empty'));

  // The gallery input takes one file at a time, so add them one at a time,
  // waiting for each upload to finish before the next.
  await step('compose-photos', async () => {
    for (const photo of photos) {
      await maker.locator('input[type=file]').nth(1).setInputFiles(photo);
      await maker.waitForTimeout(5000);
    }
    await maker.locator('input[placeholder="Which one?"]').fill('Which one for the mehndi?');
    await maker.locator('.orow, .option').first().scrollIntoViewIfNeeded();
    await shoot(maker, 'compose-photos');
  });

  await step('compose-ai', async () => {
    await maker.getByRole('button', { name: 'Let AI fill the rest' }).scrollIntoViewIfNeeded();
    await shoot(maker, 'compose-ai');
    await maker.getByRole('button', { name: 'Let AI fill the rest' }).click();
    await maker.waitForTimeout(16000);
    await shoot(maker, 'compose-filled');
  });

  await step('compose-regions', async () => {
    const mark = maker.getByRole('button', { name: /More than one thing/i }).first();
    await mark.scrollIntoViewIfNeeded();
    await mark.click();
    await maker.waitForTimeout(1500);
    const find = maker.getByRole('button', { name: /find them/i }).first();
    if (await find.count()) {
      await find.click();
      await maker.waitForTimeout(14000);
    }
    await shoot(maker, 'compose-regions');
    const close = maker.getByRole('button', { name: /done|save|close/i }).first();
    if (await close.count()) await close.click();
    await maker.waitForTimeout(1200);
  });

  let link = '';
  await step('share', async () => {
    const go = maker.getByRole('button', { name: 'Get the link' });
    await go.scrollIntoViewIfNeeded();
    await go.click();
    await maker.waitForTimeout(7000);
    link = maker.url();
    await shoot(maker, 'share');
  });
  console.log(`session: ${link}`);
  writeFileSync(join(SHOTS, 'session.txt'), link, 'utf8');

  // --- someone else opening it -------------------------------------------
  if (link.includes('/s/')) {
    const voter = await browser.newContext(PHONE).then((c) => c.newPage());
    await voter.goto(link, { waitUntil: 'networkidle' });
    await voter.waitForTimeout(1500);
    await step('vote', async () => shoot(voter, 'vote'));

    await step('vote-region', async () => {
      await voter.locator('.orow, .option').first().click();
      await voter.waitForTimeout(1200);
      await shoot(voter, 'vote-region');
    });

    await step('vote-reason', async () => {
      const name = voter.locator('input[type=text]').first();
      await name.fill('Sara');
      const why = voter.locator('textarea, input[type=text]').last();
      await why.fill('green photographs better in daylight');
      await voter.waitForTimeout(500);
      await shoot(voter, 'vote-reason');
    });

    await step('tally', async () => {
      await voter.getByRole('button', { name: /send|pick|submit/i }).last().click();
      await voter.waitForTimeout(4000);
      await shoot(voter, 'tally');
    });

    await step('verdict', async () => {
      await maker.reload({ waitUntil: 'networkidle' });
      await maker.waitForTimeout(2500);
      const close = maker.getByRole('button', { name: /close|finish|result/i }).first();
      await close.click();
      await maker.waitForTimeout(4000);
      await shoot(maker, 'verdict');
    });
    await voter.close();
  }

  await maker.close();
  await browser.close();
  console.log(`\ncaptured ${done.length}: ${done.join(', ')}`);
  if (missed.length) console.log(`missed ${missed.length}:\n  ${missed.join('\n  ')}`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
