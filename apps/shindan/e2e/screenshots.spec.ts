import type { Page } from '@playwright/test';
import { test, expect, answerAll, plan } from './helpers';

// スマホ幅（mobile プロジェクト）だけで撮る回帰スクリーンショット。基準は Linux の Chromium で作成。
// 基準の更新は npm run e2e:update（--update-snapshots=all。許容差内の小さな変更も書き換える）。
test.skip(({ viewport }) => (viewport?.width ?? 0) > 400, 'mobile のみ');

async function settle(page: Page) {
  await page.mouse.move(0, 0);
  // 「もっと便利に」の欄（訪問回数で中身が変わる）は retention.spec.ts で確かめるので、回帰スクリーンショットからは外す
  await page.addStyleTag({ content: '#rt{display:none!important}' });
  await page.evaluate(() => document.fonts.ready);
  // 画像の読みこみ完了を待つ
  await page.waitForFunction(() => Array.from(document.images).every((i) => i.complete));
}

const opts = { fullPage: true };

test('トップ', async ({ page }) => {
  await page.goto('/');
  await settle(page);
  await expect(page).toHaveScreenshot('top.png', opts);
});

test('質問 1（seed=1）', async ({ page }) => {
  await page.goto('/?seed=1');
  await page.getByRole('button', { name: '診断スタート' }).first().click();
  await expect(page.locator('.q-no')).toHaveText('Q1');
  await settle(page);
  await expect(page).toHaveScreenshot('quiz-q1.png', opts);
});

test('本人結果', async ({ page }) => {
  await answerAll(page, plan('dig', 'say'));
  await expect(page.getByRole('button', { name: '画像をダウンロード' })).toBeEnabled();
  await settle(page);
  await expect(page).toHaveScreenshot('result.png', opts);
});

test('タイプページ', async ({ page }) => {
  await page.goto('/t/buy-dig/');
  await settle(page);
  await expect(page).toHaveScreenshot('type.png', opts);
});

test('図鑑', async ({ page }) => {
  await page.goto('/types/');
  await settle(page);
  await expect(page).toHaveScreenshot('zukan.png', opts);
});

test('相性ページ', async ({ page }) => {
  await page.goto('/pair/go-say_buy-dig/');
  await expect(page.getByRole('button', { name: '画像をダウンロード' })).toBeEnabled();
  await settle(page);
  await expect(page).toHaveScreenshot('pair.png', opts);
});
