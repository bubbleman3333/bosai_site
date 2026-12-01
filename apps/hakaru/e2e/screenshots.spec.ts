import { test } from '@playwright/test';
import { tab } from './helpers.ts';

// docs/ にスマホ幅のスクリーンショットを保存する（README 用）
test('スクリーンショット', async ({ page }) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#v=convert&c=area&f=tsubo&t=m2&x=30');
  await page.screenshot({ path: 'docs/screenshot-top.png' });
  await page.getByTestId('result').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-convert.png' });
  await page.goto('oosaji-gram/');
  await page.locator('#cook-amt').fill('2');
  await page.getByTestId('cook-result').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-cook.png' });
  await page.goto('kutsu-size/');
  await page.getByTestId('size-result').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-size.png' });
  await page.goto('tsubo-tanka/');
  await page.locator('#la').fill('500');
  await page.getByTestId('land-out').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-estate.png' });
  await page.goto('./#v=table&c=mass&f=lb&t=kg&from=100&to=200&step=10');
  await page.getByTestId('conv-table').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-table.png' });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.goto('./#v=convert&c=temp&f=f&t=c&x=350');
  await tab(page, '単位換算');
  await page.screenshot({ path: 'docs/screenshot-dark.png' });
});
