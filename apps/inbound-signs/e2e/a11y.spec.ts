import { expect, test, type Page } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import { gotoFresh, makeSampleMenu } from './helpers';

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'];

async function violations(page: Page) {
  // @axe-core/playwright が参照する Playwright の型が少し新しいため、型だけ合わせる（実行時は同じ Page）
  const r = await new AxeBuilder({ page: page as unknown as ConstructorParameters<typeof AxeBuilder>[0]['page'] }).withTags(TAGS).analyze();
  return r.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length}) ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`);
}

test.describe('アクセシビリティ（axe, WCAG 2.1 A/AA）', () => {
  test('掲示物タブ', async ({ page }) => {
    await gotoFresh(page, '#/signs');
    expect(await violations(page)).toEqual([]);
  });

  test('メニュータブ（品目 1 件）', async ({ page }) => {
    await gotoFresh(page, '#/menu');
    await page.getByTestId('add-item').click();
    expect(await violations(page)).toEqual([]);
  });

  test('店舗情報タブ', async ({ page }) => {
    await gotoFresh(page, '#/shop');
    expect(await violations(page)).toEqual([]);
  });

  test('事前登録ダイアログ', async ({ page }) => {
    await gotoFresh(page, '#/signs');
    await page.locator('button[data-plan=light]').click();
    await expect(page.getByRole('dialog')).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });

  for (const l of ['en', 'zh-Hant']) {
    test(`閲覧ページ（${l}）`, async ({ page }) => {
      const href = await makeSampleMenu(page);
      await page.goto(href + `&l=${l}`);
      await page.reload();
      await expect(page.locator('.viewer')).toBeVisible();
      expect(await violations(page)).toEqual([]);
    });
  }

  test('壊れた URL の閲覧ページ', async ({ page }) => {
    await page.goto('/#m=broken');
    await expect(page.locator('.viewer-error')).toBeVisible();
    expect(await violations(page)).toEqual([]);
  });

  for (const page_ of ['terms', 'privacy', 'tokushoho']) {
    test(`法務ページ（${page_}）`, async ({ page }) => {
      await page.goto(`/legal/${page_}.html`);
      await expect(page.locator('.draft')).toContainText('雛形');
      expect(await violations(page)).toEqual([]);
    });
  }
});
