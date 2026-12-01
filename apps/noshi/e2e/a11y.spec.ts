import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { open, pick, tab } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 全タブ・注意・図・のし紙・お返し・記録帳・設定・ランディング・規約`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await open(page);
    await page.getByTestId('amount').fill('40000');
    await check(page, '目安（注意あり）');
    await pick(page, '場面', '香典');
    await page.getByTestId('soba-table').locator('summary').click();
    await check(page, '目安（香典・早見表）');
    await tab(page, '書き方');
    await check(page, '書き方');
    await tab(page, 'のし紙印刷');
    await check(page, 'のし紙');
    await tab(page, 'お返し');
    await page.getByTestId('ok-date').fill('2026-12-01');
    await page.getByTestId('ok-name').fill('山田');
    await page.getByTestId('ok-amount').fill('10000');
    await page.getByTestId('ok-add').click();
    await check(page, 'お返し');
    await tab(page, '記録帳');
    await page.getByTestId('kiroku-person').fill('田中');
    await page.getByTestId('kiroku-add').click();
    await check(page, '記録帳');
    await page.getByRole('button', { name: /設定/ }).click();
    await check(page, '設定ダイアログ');
    await page.keyboard.press('Escape');
    for (const p of ['kouden/', 'kansuuji/', 'omotegaki/', 'terms/', 'privacy/']) {
      await page.goto(p);
      await page.locator('#about, main').first().waitFor();
      await check(page, p);
    }
  });
}
