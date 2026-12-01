import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { fillRoster, open, pressSpace, ROSTER, tool } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 全ツールの入力と結果・ダイアログ・全画面・ランディング・規約`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await open(page);
    await check(page, 'ルーレット（初期）');
    await page.getByRole('button', { name: '回す' }).click();
    await page.getByText('まとめて入力・貼り付け').click();
    await check(page, 'ルーレット（結果）');
    await tool(page, '抽選');
    await fillRoster(page, ROSTER + '\n佐藤');
    await page.getByLabel('景品ごとに抽選する').check();
    await page.getByRole('button', { name: '名簿を保存' }).click();
    await check(page, '抽選（入力）');
    await page.getByRole('button', { name: '抽選する' }).click();
    await page.getByRole('button', { name: '残りをまとめて発表' }).click();
    await check(page, '抽選（結果）');
    for (const t of ['チーム分け', '順番決め', '席替え', 'ビンゴ', 'サイコロ・数字']) {
      await tool(page, t);
      await check(page, `${t}（入力）`);
      await pressSpace(page);
      await page.waitForTimeout(150);
      await check(page, `${t}（結果）`);
    }
    await tool(page, 'あみだくじ');
    await check(page, 'あみだくじ（入力）');
    await page.getByRole('button', { name: 'あみだくじを作る' }).click();
    await page.getByRole('button', { name: '全員の結果を見る' }).click();
    await check(page, 'あみだくじ（結果）');
    await page.getByRole('button', { name: '抽選の記録を保存' }).click();
    await check(page, '記録ダイアログ');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: /共有/ }).click();
    await check(page, '共有ダイアログ');
    await page.keyboard.press('Escape');
    await page.locator('#history summary').click();
    await check(page, '記録の一覧');
    await page.getByRole('button', { name: /^⛶? ?全画面$/ }).click();
    await check(page, '全画面');
    await page.keyboard.press('Escape');
    await page.locator('.stage .card-h').click();
    await page.keyboard.press('?');
    await check(page, 'キーボード操作');
    await page.goto('sekigae/');
    await check(page, 'ランディング');
    await page.goto('terms/');
    await check(page, '利用規約');
    await page.goto('privacy/');
    await check(page, 'プライバシー');
  });
}
