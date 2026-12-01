import { expect, test } from '@playwright/test';

// 「ほかの無料ツール」: 全ツールの入口（Dougubako）と関連ツールへのリンクが、フッターとページ下部にある。
// ラベルは apps/dougubako/src/data/tools.ts の label と同じ文字
const RELATED = [['chijimi', '画像の圧縮・変換'], ['qrin', 'QR コードの作成・読み取り'], ['mojikazoe', '文字数カウント＆文章チェック']];

for (const path of ['./', 'contrast/', 'wairo/aiiro/', 'terms/']) {
  test(`ほかの無料ツール（${path}）: フッターから Dougubako と関連ツールへリンクしている`, async ({ page }) => {
    await page.goto(path);
    const foot = page.getByRole('navigation', { name: 'ほかの無料ツール（フッター）' });
    await expect(foot.getByRole('link', { name: 'すべての無料ツール（Dougubako）' })).toHaveAttribute('href', '/bosai_site/tools/');
    for (const [id, label] of RELATED) await expect(foot.getByRole('link', { name: label, exact: true })).toHaveAttribute('href', `/bosai_site/${id}/`);
    if (path === 'terms/') return;
    const sec = page.locator('section.other-tools-sec');
    await expect(sec.getByRole('heading', { name: 'ほかの無料ツール' })).toBeVisible();
    for (const [id, label] of RELATED) await expect(sec.getByRole('link', { name: label, exact: true })).toHaveAttribute('href', `/bosai_site/${id}/`);
  });
}

test('ラベルが Dougubako の一覧と同じ', async () => {
  const { TOOLS } = await import('../../dougubako/src/data/tools.ts');
  for (const [id, label] of RELATED) expect(TOOLS.find((t: { id: string }) => t.id === id)?.label).toBe(label);
});
