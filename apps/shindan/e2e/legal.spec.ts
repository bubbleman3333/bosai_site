import { test, expect } from './helpers';

for (const [path, title] of [
  ['/about/', '運営者情報'],
  ['/terms/', '利用規約'],
  ['/privacy/', 'プライバシーポリシー'],
] as const) {
  test(`${title}: 静的ページとして開け、雛形の注意書きが出る`, async ({ page }) => {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(title);
    await expect(page).toHaveTitle(`${title}｜推し活いきもの診断`);
    await expect(page.getByTestId('legal-draft')).toBeVisible();
    await expect(page.locator('body')).toContainText('【運営者名】');
  });
}

test('フッターから法務ページへ・外部送信は環境変数なしでは無し', async ({ page }) => {
  await page.goto('/');
  const footer = page.locator('footer');
  await footer.getByRole('link', { name: 'プライバシーポリシー' }).click();
  await expect(page).toHaveURL(/\/privacy\/$/);
  await expect(page.getByTestId('external-none')).toBeVisible();
  await expect(page.getByTestId('external-table')).toHaveCount(0);
  await expect(page.locator('table')).toContainText('shindan:history');
  await footer.getByRole('link', { name: '利用規約' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('利用規約');
});
