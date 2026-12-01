import { expect, test } from '@playwright/test';

// 「ほかの無料ツール」: 全ツールの入口（Dougubako）と関連ツールへのリンクが、フッター（日本語版の全ページ）にある
const RELATED = [["kujibiki", "抽選・ルーレット・チーム分け"], ["tatan", "タイピング練習"], ["hiroba", "日程調整と出欠"]];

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
