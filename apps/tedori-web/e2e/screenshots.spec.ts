import { expect, test } from '@playwright/test';
import { tab } from './helpers.ts';

// docs/ にスマホ幅のスクリーンショットを保存する（README 用）
test('スクリーンショット', async ({ page }) => {
  test.setTimeout(60_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('./#v=calc&pf=mercari&price=3000&cost=1000&sid=mercari-nekopos');
  await page.screenshot({ path: 'docs/screenshot-top.png' });
  await page.locator('.price-tag').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-calc.png' });
  await page.getByTestId('compare').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-compare.png' });
  await tab(page, '逆算');
  await page.getByLabel('目標の利益（円）').fill('1000');
  await page.getByRole('heading', { name: '必要な販売価格' }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-reverse.png' });
  await tab(page, '送料');
  await page.screenshot({ path: 'docs/screenshot-shipping.png' });
  await tab(page, '値下げ');
  await page.getByRole('heading', { name: 'ここまで下げられます' }).scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-nesage.png' });
  await tab(page, 'まとめて');
  await page.getByLabel(/1 行に「商品名/).fill('ワンピース\t3000\t1000\t210\nスニーカー\t6800\t4000\t850\n文庫本 3 冊\t800\t300\t175');
  await page.getByRole('button', { name: '取り込む' }).click();
  await page.screenshot({ path: 'docs/screenshot-batch.png' });
  await page.locator('.toast').filter({ hasText: /./ }).waitFor({ state: 'detached', timeout: 6000 }).catch(() => {});
  await expect(page.locator('.toast')).toBeEmpty({ timeout: 6000 });
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await tab(page, '手数料・利益');
  await page.locator('.price-tag').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-dark.png' });
});
