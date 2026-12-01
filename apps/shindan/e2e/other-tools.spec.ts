import { expect, test } from '@playwright/test';

// 「ほかの無料ツール」: 全ツールの入口（Dougubako）と関連ツールへのリンクが、フッター（日本語版の全ページ）にある
const RELATED = [["hizuke", "日付・年齢・和暦の計算"], ["tatekae", "割り勘・立替の精算"], ["chijimi", "画像の圧縮・変換"]];

test('ほかの無料ツール: フッターから Dougubako と関連ツールへリンクしている', async ({ page }) => {
  await page.goto('./types/');
  const foot = page.getByRole('navigation', { name: 'ほかの無料ツール（フッター）' });
  await expect(foot.getByRole('link', { name: 'すべての無料ツール（Dougubako）' })).toHaveAttribute('href', '/bosai_site/tools/');
  for (const [id, label] of RELATED) {
    await expect(foot.getByRole('link', { name: label, exact: true })).toHaveAttribute('href', `/bosai_site/${id}/`);
  }
});

test('英語版には日本語ツールへのリンクを出さない', async ({ page }) => {
  await page.goto('./en/');
  await expect(page.locator('footer')).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'ほかの無料ツール（フッター）' })).toHaveCount(0);
});
