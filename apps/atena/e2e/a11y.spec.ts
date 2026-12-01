import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { addSample } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 空の画面・住所録の編集・各タブ・取り込み・操作一覧・ランディング・規約`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.goto('./');
    await check(page, '空の画面');
    await addSample(page);
    await page.getByRole('button', { name: /^山田 太郎.* を編集$/ }).click();
    await check(page, '住所録の編集');
    for (const t of ['宛名ラベル', '封筒・はがき', '名刺', '差出人']) {
      await page.getByRole('tab', { name: t }).click();
      await check(page, t);
    }
    await page.getByRole('tab', { name: '住所録' }).click();
    await page.getByTestId('open-import').click();
    await check(page, '取り込み');
    await page.getByRole('button', { name: '例の CSV で試す' }).click();
    await check(page, '列の対応');
    await page.keyboard.press('Escape');
    await page.locator('body').click({ position: { x: 2, y: 2 } });
    await page.keyboard.press('?');
    await expect(page.getByRole('dialog')).toBeVisible();
    await check(page, 'キーボード操作');
    await page.keyboard.press('Escape');
    for (const p of ['meishi/', 'keishou/', 'terms/', 'privacy/']) {
      await page.goto(p);
      await check(page, p);
    }
  });
}
