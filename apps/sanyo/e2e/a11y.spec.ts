import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { openTool } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 全ツール・切り替え・ダイアログ・ランディング・規約`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.goto('./');
    await check(page, 'トップ');
    for (const t of ['割引・値引き', '給与の手取り', 'ローン返済', '積立・複利', '時給・月給・日割り', '％の計算', '単価比較', '割り勘', '年末の税金']) {
      await openTool(page, t);
      await page.locator('details.more, details.table-block').evaluateAll((els) => els.forEach((e) => ((e as HTMLDetailsElement).open = true)));
      await check(page, t);
    }
    await page.goto('./invoice/');
    await check(page, '複数品目');
    await page.goto('./kuriage-hensai/');
    await check(page, '繰上げ返済');
    await page.goto('./kariire-kanougaku/');
    await check(page, '借入可能額');
    await page.goto('./mokuhyo-tsumitate/');
    await check(page, '目標積立');
    await page.goto('./hiwari/');
    await check(page, '日割り');
    for (const path of ['furusato-nozei/?t=zeikin&mode=furusato&don=100000', 'nenmatsu-chousei/?t=zeikin&mode=nenmatsu&lg=100000', 'iryouhi-koujo/?t=zeikin&mode=iryouhi&otc=60000', 'jutaku-loan-koujo/?t=zeikin&mode=jutaku&jin=loan']) {
      await page.goto(`./${path}`);
      await page.locator('details.more, details.table-block, details.basis').evaluateAll((els) => els.forEach((e) => ((e as HTMLDetailsElement).open = true)));
      await check(page, path);
    }
    await page.goto('./waribiki-gyakusan/');
    await check(page, '元値の逆算');
    await page.getByRole('button', { name: /^履歴（/ }).click();
    await check(page, '履歴ダイアログ');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: '表示の設定' }).click();
    await check(page, '設定ダイアログ');
    await page.keyboard.press('Escape');
    await page.goto('terms/');
    await check(page, '利用規約');
    await page.goto('privacy/');
    await check(page, 'プライバシー');
  });
}
