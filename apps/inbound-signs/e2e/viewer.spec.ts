import { expect, test } from '@playwright/test';
import { makeSampleMenu } from './helpers';

const LANGS = ['ja', 'zh-Hans', 'zh-Hant', 'ko', 'en'] as const; // 最後を en にして英語の免責を確認する

test.describe('閲覧ページ', () => {
  test('5 言語の切り替えで文言と <html lang> が変わる', async ({ page, browser }) => {
    const href = await makeSampleMenu(page);
    const ctx = await browser.newContext({ viewport: { width: 360, height: 780 }, locale: 'en-US' });
    const m = await ctx.newPage();
    await m.goto(href);
    await expect(m.locator('.v-langs button.active')).toHaveText('English');
    const seen = new Map<string, string>();
    for (const l of LANGS) {
      await m.locator(`.v-langs button[data-lang="${l}"]`).click();
      await expect(m.locator(`.v-langs button[data-lang="${l}"]`)).toHaveAttribute('aria-pressed', 'true');
      const chip = await m.locator('.v-item').nth(1).locator('.v-allergens .v-chip').first().innerText();
      const picto = await m.locator('.v-picto').first().innerText();
      const disc = await m.locator('.v-disclaimer p').innerText();
      const lang = await m.evaluate(() => document.documentElement.lang);
      seen.set(l, [chip, picto, disc, lang].join('|'));
    }
    const parts = [...seen.values()].map((v) => v.split('|'));
    for (let i = 0; i < 4; i++) expect(new Set(parts.map((p) => p[i])).size).toBe(5);
    await expect(m.locator('.v-disclaimer')).toContainText('final verification');
    await expect(m.locator('.v-machine')).toBeVisible();
    await ctx.close();
  });

  test('&l= の指定とブラウザ言語（zh-TW）で初期言語が決まる', async ({ page, browser }) => {
    const href = await makeSampleMenu(page);
    const ctx = await browser.newContext({ locale: 'zh-TW' });
    const t = await ctx.newPage();
    await t.goto(href);
    await expect(t.locator('.v-langs button.active')).toHaveText('繁體中文');
    await t.goto(href + '&l=ko');
    await t.reload();
    await expect(t.locator('.v-langs button.active')).toHaveText('한국어');
    await ctx.close();
  });

  test('壊れた URL では 5 言語でエラー文を出す', async ({ page }) => {
    await page.goto('/#m=!!!broken');
    const err = page.locator('.viewer-error');
    await expect(err).toContainText('broken or incomplete');
    await expect(err).toContainText('壊れている');
    await expect(err).toContainText('손상');
    await expect(err.locator('p')).toHaveCount(7);
  });

  test('360px 幅で横スクロールしない', async ({ page, browser }) => {
    const href = await makeSampleMenu(page);
    const ctx = await browser.newContext({ viewport: { width: 360, height: 780 } });
    const m = await ctx.newPage();
    await m.goto(href);
    await expect(m.locator('.v-item')).toHaveCount(3);
    expect(await m.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    await ctx.close();
  });
});
