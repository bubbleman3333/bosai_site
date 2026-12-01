import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { tab } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 全画面・全タブ・終了・ダイアログ・ランディング・規約`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.clock.install({ time: new Date('2026-12-01T14:00:00+09:00') });
    await page.goto('3pun/');
    await check(page, '3分タイマー');
    await page.getByTestId('presets').getByRole('button', { name: '1分', exact: true }).click();
    await page.getByRole('button', { name: '☆ よく使う設定に保存' }).click();
    await page.clock.runFor(61_000);
    await check(page, 'タイマー（終了・複数・よく使う）');
    await page.getByTestId('timer-card').first().getByRole('button', { name: '全画面' }).click();
    await check(page, '全画面（タイマー）');
    await page.getByTestId('big-close').click();
    await tab(page, 'ストップウォッチ');
    await page.getByTestId('sw-toggle').click();
    await page.clock.runFor(3000);
    await page.getByTestId('sw-lap').click();
    await page.clock.runFor(2000);
    await page.getByTestId('sw-lap').click();
    await page.getByTestId('sw-toggle').click();
    await page.getByTestId('sw-save').click();
    await check(page, 'ストップウォッチ');
    await tab(page, 'インターバル');
    await page.getByTestId('iv-toggle').click();
    await page.clock.runFor(12_000);
    await check(page, 'インターバル（運動）');
    await page.clock.runFor(20_000);
    await check(page, 'インターバル（休憩）');
    await tab(page, 'プレゼン');
    await check(page, 'プレゼン');
    for (const [s, runMs] of [['standard', 0], ['board', 8 * 60_000], ['projector', 60_000], ['white', 60_000]] as const) {
      await page.locator('#pres-scheme').selectOption(s);
      if (s === 'standard') await page.getByTestId('pres-toggle').click();
      await page.clock.runFor(runMs);
      await page.getByTestId('pres-big').click();
      await check(page, `プレゼン全画面（${s}）`);
      await page.getByTestId('big-close').click();
    }
    await tab(page, '時計');
    await page.getByTestId('chime-every').selectOption('60');
    await check(page, '時計');
    await tab(page, '設定');
    await check(page, '設定');
    await page.locator('body').click({ position: { x: 2, y: 2 } });
    await page.keyboard.press('?');
    await check(page, 'キーボード操作');
    await page.keyboard.press('Escape');
    for (const p of ['./', 'world-clock/', 'jikan-gire/', 'terms/', 'privacy/']) {
      await page.goto(p);
      await check(page, p);
    }
  });
}
