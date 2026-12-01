import { expect, test } from '@playwright/test';

// 「ほかの無料ツール」: 全ツールの入口（Dougubako）と関連ツールへのリンクが、フッターとページ下部にある
const RELATED = [
  ['nenga', '年賀状の文例と年末年始の便利帳'],
  ['hyou', 'CSV・表データの変換と整形'],
  ['qrin', 'QR コードの作成・読み取り'],
];

for (const path of ['./', 'label/', 'terms/']) {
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

test('関連ツールのラベルは Dougubako の一覧と同じ文字', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../../dougubako/src/data/tools.ts', import.meta.url), 'utf8');
  for (const [id, label] of RELATED) expect(src).toMatch(new RegExp(`id: '${id}',[\\s\\S]{0,120}label: '${label}'`));
});
