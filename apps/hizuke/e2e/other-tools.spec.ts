import { expect, test } from '@playwright/test';

// 「ほかの無料ツール」: 全ツールの入口（Dougubako）と関連ツールへのリンクが、フッターとページ下部にある
const RELATED = [["sanyo", "お金の計算まとめ"], ["mojikazoe", "文字数カウント＆文章チェック"], ["freelance-docs", "請求書・見積書の作成"]];

test('ほかの無料ツール: フッターとページ下部から Dougubako と関連ツールへリンクしている', async ({ page }) => {
  await page.goto('./nissu/');
  const foot = page.getByRole('navigation', { name: 'ほかの無料ツール（フッター）' });
  await expect(foot.getByRole('link', { name: 'すべての無料ツール（Dougubako）' })).toHaveAttribute('href', '/bosai_site/tools/');
  const sec = page.locator('section.other-tools-sec');
  await expect(sec.getByRole('heading', { name: 'ほかの無料ツール' })).toBeVisible();
  await expect(sec.getByRole('link', { name: /すべての無料ツールを見る/ })).toHaveAttribute('href', '/bosai_site/tools/');
  for (const [id, label] of RELATED) {
    await expect(foot.getByRole('link', { name: label, exact: true })).toHaveAttribute('href', `/bosai_site/${id}/`);
    await expect(sec.getByRole('link', { name: label, exact: true })).toHaveAttribute('href', `/bosai_site/${id}/`);
  }
});
