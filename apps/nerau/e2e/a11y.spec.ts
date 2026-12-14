import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { open, play, start, tab } from './helpers.ts';

async function check(page: Page, label: string, include?: string) {
  let b = new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']);
  if (include) b = b.include(include);
  const r = await b.analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 説明の各タブ・ランディング・規約`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await open(page);
    await check(page, '遊び方');
    for (const t of ['武器', '敵', '強化', '記録']) {
      await tab(page, t);
      await check(page, t);
    }
    await page.evaluate(() => localStorage.setItem('nerau:records', JSON.stringify({ runs: 2, kills: 40, best: { normal: { score: 5200, wave: 4, kills: 31, time: 204, date: '2026-12-14' } } })));
    await open(page, 'sumaho/');
    await tab(page, '記録');
    await page.getByRole('button', { name: '記録を消す' }).click();
    await check(page, '記録（あり）');
    await page.goto('boss/');
    await check(page, 'ランディング');
    await page.goto('terms/');
    await check(page, '利用規約');
    await page.goto('privacy/');
    await check(page, 'プライバシー');
  });
}

test('axe: ゲームのメニュー（タイトル・設定・ポーズ・強化の選択・結果）', async ({ page }) => {
  test.setTimeout(300_000);
  type Hook = { clearWave: () => void; hurt: (n: number) => void };
  const hook = (fn: (h: Hook) => void) => page.evaluate(`(${fn.toString()})(window.__nerau)`);
  await open(page);
  await play(page);
  await check(page, 'タイトル', '.nr-root');
  await page.getByRole('button', { name: '設定' }).click();
  await check(page, '設定', '.nr-root');
  await page.getByRole('button', { name: 'もどる' }).click();
  await start(page);
  await page.keyboard.press('KeyP');
  await expect(page.getByRole('dialog', { name: 'ポーズメニュー' })).toBeVisible();
  await check(page, 'ポーズ', '.nr-root');
  await page.getByRole('button', { name: 'つづける' }).click();
  await hook((h) => h.clearWave());
  await expect(page.getByRole('dialog', { name: '強化の選択' })).toBeVisible({ timeout: 120_000 });
  await check(page, '強化の選択', '.nr-root');
  await expect.poll(async () => {
    await page.locator('.nr-card').first().click();
    return page.locator('.nr-card').count();
  }, { timeout: 60_000 }).toBe(0);
  await hook((h) => {
    h.hurt(9999);
    h.hurt(9999);
  });
  await expect(page.getByRole('dialog', { name: '結果' })).toBeVisible({ timeout: 120_000 });
  await check(page, '結果', '.nr-root');
});
