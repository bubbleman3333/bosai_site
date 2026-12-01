import { test, type Page } from '@playwright/test';
import { fill } from './helpers.ts';

// スマホ（390×844）とデスクトップ（1280×860）の画面を docs/ に保存する
const sizes = [
  { name: 'mobile', width: 390, height: 844, scale: 2 },
  { name: 'desktop', width: 1280, height: 900, scale: 1 },
];

async function open(page: Page, path: string, scheme: 'light' | 'dark' = 'light') {
  await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
  await page.goto(path);
  await page.waitForTimeout(150);
}

for (const s of sizes) {
  test(`スクリーンショット（${s.name}）`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: s.scale, locale: 'ja-JP' });
    const page = await ctx.newPage();
    const scrollTool = async () => {
      if (s.name === 'mobile') await page.locator('#tool').evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 8));
    };
    await open(page, './');
    await fill(page, '税抜の金額', '1980');
    await page.locator('#tool').click({ position: { x: 4, y: 4 } });
    await page.screenshot({ path: `docs/${s.name}-shohizei.png` });
    await open(page, './invoice/');
    await scrollTool();
    await page.screenshot({ path: `docs/${s.name}-invoice.png` });
    await open(page, './tedori/');
    await scrollTool();
    await page.screenshot({ path: `docs/${s.name}-tedori.png` });
    await open(page, './kuriage-hensai/');
    await scrollTool();
    await page.screenshot({ path: `docs/${s.name}-loan.png` });
    await open(page, './tsumitate/', 'dark');
    if (s.name === 'mobile') await page.locator('.chart').scrollIntoViewIfNeeded();
    else await scrollTool();
    await page.screenshot({ path: `docs/${s.name}-dark-tsumitate.png` });
    await open(page, './furusato-nozei/');
    if (s.name === 'mobile') await page.locator('#tool .result').evaluate((e) => window.scrollTo(0, e.getBoundingClientRect().top + window.scrollY - 8));
    else await scrollTool();
    await page.screenshot({ path: `docs/${s.name}-furusato.png` });
    await open(page, './nenmatsu-chousei/?t=zeikin&mode=nenmatsu&lg=100000&ide=144000', 'dark');
    await scrollTool();
    await page.screenshot({ path: `docs/${s.name}-dark-nenmatsu.png` });
    await open(page, './warikan/');
    await scrollTool();
    await page.screenshot({ path: `docs/${s.name}-warikan.png` });
    await ctx.close();
  });
}
