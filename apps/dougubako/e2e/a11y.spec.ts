import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { ALL_PATHS } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 全ページ・検索結果・お気に入り`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    for (const p of ALL_PATHS) {
      await page.goto(`./${p}`);
      await check(page, p || 'トップ');
    }
    await page.goto('./');
    await page.getByLabel('やりたいことで探す').fill('pdf');
    await expect(page.locator('.hits')).toBeVisible();
    await check(page, '検索結果');
    await page.getByLabel('やりたいことで探す').fill('zzzzqqq');
    await check(page, '検索 0 件');
    await page.getByLabel('やりたいことで探す').fill('');
    await page.getByRole('button', { name: 'Sanyoをお気に入りに追加' }).first().click();
    await page.getByRole('button', { name: 'Mojikazoeをお気に入りに追加' }).first().click();
    await check(page, 'お気に入りあり');
  });
}
