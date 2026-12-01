import { test, type Page } from '@playwright/test';
import { tab } from './helpers.ts';

// docs/ にスマホ幅のスクリーンショットを保存する（README 用）
const shot = (page: Page, name: string) => page.screenshot({ path: `docs/screenshot-${name}.png` });

test('スクリーンショット', async ({ page }) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.clock.install({ time: new Date('2026-12-01T14:00:00+09:00') });
  await page.goto('./');
  const presets = page.getByTestId('presets');
  await presets.getByRole('button', { name: '3分' }).click();
  await presets.getByRole('button', { name: '10分' }).click();
  await page.clock.runFor(48_000);
  await shot(page, 'top');
  await page.getByTestId('timers').scrollIntoViewIfNeeded();
  await shot(page, 'timers');
  await page.getByTestId('timer-card').first().getByRole('button', { name: '全画面' }).click();
  await shot(page, 'fullscreen');
  await page.getByTestId('big-close').click();
  await tab(page, 'ストップウォッチ');
  await page.getByTestId('sw-toggle').click();
  for (const ms of [62_340, 58_910, 60_120]) {
    await page.clock.runFor(ms);
    await page.getByTestId('sw-lap').click();
  }
  await page.clock.runFor(21_070);
  await page.getByTestId('sw-toggle').click();
  await shot(page, 'stopwatch');
  await page.goto('interval/');
  await page.getByTestId('iv-toggle').click();
  await page.clock.runFor(14_200);
  await shot(page, 'interval');
  await page.goto('presentation/');
  await page.getByTestId('pres-toggle').click();
  await page.clock.runFor(8 * 60_000 + 20_000);
  await page.getByTestId('pres-big').click();
  await shot(page, 'presentation');
  await page.getByTestId('big-close').click();
  await page.goto('world-clock/');
  await page.locator('#city-add').selectOption('dubai');
  await page.getByRole('button', { name: '追加', exact: true }).click();
  await shot(page, 'world-clock');
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto('3pun/');
  await page.getByTestId('timer-toggle').click();
  await page.clock.runFor(95_000);
  await shot(page, 'dark');
});
