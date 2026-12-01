import { test, type Page } from '@playwright/test';
import { NOW } from './helpers.ts';

// スマホ幅とデスクトップの両方を docs/ に保存する（mobile プロジェクトだけで実行し、ここで viewport を変える）
const sizes = [
  { name: 'mobile', width: 390, height: 844, scale: 2 },
  { name: 'desktop', width: 1280, height: 860, scale: 1 },
];

const SHOTS: Array<{ file: string; path: string; dark?: boolean; scrollTo?: string }> = [
  { file: 'nissu', path: './?t=nissu&a=2026-12-01&b=2027-03-31' },
  { file: 'kigen', path: 'kigen/?t=kigen&start=2026-12-01&rule=months&n=3&adj=next&title=%E8%BB%A2%E5%B1%85%E5%B1%8A' },
  { file: 'nenrei', path: 'nenrei/?t=nenrei&birth=2019-04-01', scrollTo: '.result' },
  { file: 'eigyoubi-dark', path: 'eigyoubi/?t=eigyoubi&base=2026-12-25&n=3&bz=w06%7Ch1%7Ca12.29-1.3~%E5%B9%B4%E6%9C%AB%E5%B9%B4%E5%A7%8B%EF%BC%8812%2F29%E3%80%9C1%2F3%EF%BC%89', dark: true },
  { file: 'shukujitsu', path: 'shukujitsu/', scrollTo: '.result' },
];

async function shot(page: Page, s: (typeof SHOTS)[number], size: string) {
  await page.emulateMedia({ colorScheme: s.dark ? 'dark' : 'light', reducedMotion: 'reduce' });
  await page.goto(s.path);
  if (s.scrollTo && size === 'mobile') await page.locator(s.scrollTo).first().evaluate((el) => el.scrollIntoView({ block: 'start' }));
  await page.waitForTimeout(150);
  await page.screenshot({ path: `docs/${size}-${s.file}.png` });
}

for (const size of sizes) {
  test(`スクリーンショット（${size.name}）`, async ({ browser }) => {
    const ctx = await browser.newContext({ viewport: { width: size.width, height: size.height }, deviceScaleFactor: size.scale, locale: 'ja-JP', timezoneId: 'Asia/Tokyo' });
    const page = await ctx.newPage();
    await page.clock.setFixedTime(NOW);
    for (const s of SHOTS) await shot(page, s, size.name);
    await ctx.close();
  });
}
