import { expect, test } from '@playwright/test';

// 「ほかの無料ツール」: 全ツールの入口（Dougubako）と関連ツールへのリンクが、フッターにある（このアプリは用途別ページがないのでフッターだけ）
const RELATED = [["qrin", "QR コードの作成・読み取り"], ["chijimi", "画像の圧縮・変換"], ["freelance-docs", "請求書・見積書の作成"]];

test('ほかの無料ツール: フッターから Dougubako と関連ツールへリンクしている', async ({ page }) => {
  await page.goto('./');
  const foot = page.getByRole('navigation', { name: 'ほかの無料ツール（フッター）' });
  await expect(foot.getByRole('link', { name: 'すべての無料ツール（Dougubako）' })).toHaveAttribute('href', '/bosai_site/tools/');
  for (const [id, label] of RELATED) {
    await expect(foot.getByRole('link', { name: label, exact: true })).toHaveAttribute('href', `/bosai_site/${id}/`);
  }
});
