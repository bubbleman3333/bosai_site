import { expect, test } from '@playwright/test';
import { collectExternal, gotoFresh } from './helpers';

test('法務ページ 3 枚がフッターからたどれ、雛形の帯と法的助言でない旨が出る', async ({ page }) => {
  const external = collectExternal(page);
  for (const [name, title] of [
    ['利用規約', '利用規約'],
    ['プライバシーポリシー', 'プライバシーポリシー'],
    ['特定商取引法に基づく表記', '特定商取引法に基づく表記'],
  ]) {
    await gotoFresh(page, '#/signs');
    await page.locator('.legal-links').getByRole('link', { name, exact: true }).click();
    await expect(page.locator('h1')).toHaveText(title);
    await expect(page.locator('.draft')).toContainText('法的助言ではありません');
    await expect(page.locator('.fill').first()).toContainText('【');
  }
  expect(external).toEqual([]);
});
