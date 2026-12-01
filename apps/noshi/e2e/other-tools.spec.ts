import { expect, test } from '@playwright/test';

// 「ほかの無料ツール」: 全ツールの入口（Dougubako）と関連ツールへのリンクが、フッターとページ下部にある
const RELATED = [['nenga', '年賀状の文例と年末年始の便利帳'], ['keigo', '敬語の言い換えとビジネスメール文例'], ['hizuke', '日付・年齢・和暦の計算']];

for (const path of ['./', 'kouden/', 'terms/']) {
  test(`ほかの無料ツール（${path}）: フッターから Dougubako と関連ツールへリンクしている`, async ({ page }) => {
    await page.goto(path);
    const foot = page.getByRole('navigation', { name: 'ほかの無料ツール（フッター）' });
    await expect(foot.getByRole('link', { name: 'すべての無料ツール（Dougubako）' })).toHaveAttribute('href', '/bosai_site/tools/');
    for (const [id, label] of RELATED) await expect(foot.getByRole('link', { name: label, exact: true })).toHaveAttribute('href', `/bosai_site/${id}/`);
    if (path === 'terms/') return;
    const sec = page.locator('section.other-tools-sec');
    await expect(sec.getByRole('heading', { name: 'ほかの無料ツール' })).toBeVisible();
    await expect(sec.getByRole('link', { name: /すべての無料ツールを見る/ })).toHaveAttribute('href', '/bosai_site/tools/');
    for (const [id, label] of RELATED) await expect(sec.getByRole('link', { name: label, exact: true })).toHaveAttribute('href', `/bosai_site/${id}/`);
  });
}
