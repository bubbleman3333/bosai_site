import { test } from '@playwright/test';
import { fillSlots, open, pick, tab } from './helpers.ts';
import { SAMPLE_TEXT } from '../src/lib/check.ts';

// README 用のスクリーンショット（docs/）。モバイル幅で撮る
test('スクリーンショット', async ({ page }) => {
  test.setTimeout(90_000);
  await open(page);
  await page.screenshot({ path: 'docs/screenshot-top.png' });
  await page.getByTestId('jisho-q').fill('言う');
  await page.getByTestId('entries').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-jisho.png' });
  await tab(page, '文章チェック');
  await page.getByTestId('check-input').fill(SAMPLE_TEXT);
  await page.getByTestId('findings-hl').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-check.png' });
  await tab(page, 'メール文例');
  await pick(page, '目的', 'お礼');
  await fillSlots(page, { aiteKaisha: '株式会社サンプル', aiteName: '田中', youken: '新商品のお打ち合わせ', jibunKaisha: '株式会社テスト', jibunName: '山田' });
  await page.getByTestId('mail-preview').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-mail.png' });
  await tab(page, 'クッション言葉・挨拶');
  await pick(page, '種類', '時候の挨拶');
  await page.screenshot({ path: 'docs/screenshot-kotoba.png' });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.setViewportSize({ width: 1280, height: 860 });
  await open(page, 'owabi-mail/');
  await page.screenshot({ path: 'docs/screenshot-desktop-dark.png' });
});
