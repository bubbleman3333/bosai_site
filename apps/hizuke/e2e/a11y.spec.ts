import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { open, setDate } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 全ツール・ダイアログ・早見表・規約`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await open(page);
    await check(page, '日数');
    await setDate(page, '終了日', '2026/2/30');
    await check(page, '日数（エラー）');
    await open(page, 'nanichigo/');
    await check(page, '何日後');
    await open(page, 'eigyoubi/?t=eigyoubi&mode=count');
    await page.locator('.biz-settings summary').click();
    await page.getByRole('button', { name: '年末年始（12/29〜1/3）' }).click();
    await page.getByText('期間中の祝日・会社の休み').click();
    await check(page, '営業日');
    await open(page, 'kigen/?t=kigen&start=2026-12-06&adj=next');
    await check(page, '期限');
    await open(page, 'nenrei/?t=nenrei&birth=1966-12-01');
    await check(page, '年齢');
    await open(page, 'wareki/?t=wareki&q=S64.1.8');
    await check(page, '和暦（警告）');
    await open(page, 'jikan/?t=jikan&mode=work&w=9:00_18:00_60,x_18:00_');
    await check(page, '時間（勤務）');
    await open(page, 'shukujitsu/');
    await check(page, '祝日');
    for (const name of [/^履歴（/, '表示の設定', 'キー操作の一覧']) {
      await page.getByRole('button', { name }).click();
      await expect(page.getByRole('dialog')).toBeVisible();
      await check(page, `ダイアログ ${name}`);
      await page.keyboard.press('Escape');
    }
    for (const p of ['nenrei-hayamihyou/', 'wareki-hayamihyou/', 'gakunen/', 'shukujitsu/2027/', 'terms/', 'privacy/']) {
      await page.goto(p);
      await check(page, p);
    }
  });
}
