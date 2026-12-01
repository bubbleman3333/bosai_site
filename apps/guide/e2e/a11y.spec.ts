import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { CATEGORY_PATHS, SLUGS } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

const PATHS = ['', ...SLUGS.slice(0, 6), 'wifi-qr-tsukurikata/', CATEGORY_PATHS[0], 'about/', 'terms/', 'privacy/'];

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: トップ・記事・カテゴリ・タグ・規約・検索結果`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    for (const p of PATHS) {
      await page.goto(`./${p.endsWith('/') || !p ? p : `${p}/`}`);
      await check(page, p || 'トップ');
    }
    await page.goto('./');
    await page.locator('.tag-list a').first().click();
    await check(page, 'タグ');
    await page.goto('./');
    await page.getByLabel('記事を探す').fill('zzzzqqq');
    await check(page, '検索 0 件');
  });
}
