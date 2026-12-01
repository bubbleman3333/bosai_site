import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { openTab, type } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 各タブ・ダイアログ・ランディング・規約`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.goto('./');
    await check(page, 'トップ（空）');
    await type(page, 'まず最初に、私の友人の家の犬について書きます。犬は白いです。毎朝早く起きれるので散歩します。ＡＢＣとABC。\n明日は雨だ。');
    for (const t of ['数える', '目標・媒体', 'チェック', '整形', '分析', '原稿用紙']) {
      await openTab(page, t);
      if (t === '目標・媒体') {
        await page.getByRole('button', { name: '400 字以内' }).click();
        await page.getByText('すべての媒体で確認する').click();
      }
      if (t === 'チェック') {
        await page.getByText(/チェックする項目/).click();
        await page.locator('.issue').first().click();
      }
      if (t === '分析') await page.locator('.rank-btn').first().click();
      await check(page, t);
    }
    await page.getByRole('button', { name: 'Pro' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await check(page, 'Pro ダイアログ');
    await page.keyboard.press('Escape');
    await page.goto('./genkou-youshi/');
    await check(page, '原稿用紙のページ');
    await page.goto('./x-moji-count/');
    await check(page, 'X のページ');
    await page.goto('terms/');
    await check(page, '利用規約');
    await page.goto('privacy/');
    await check(page, 'プライバシー');
  });
}
