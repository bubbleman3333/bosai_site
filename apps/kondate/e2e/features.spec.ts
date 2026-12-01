import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { BUILTIN_RECIPES } from '../src/data/recipes.ts';
import { checkWeek } from '../src/core/menu.ts';
import { NOW, dishTitles, makeWeek, stored, tab, watchExternal } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: NOW });
});

test('通しの流れ: 換算 → 献立の自動作成 → 入れ替え → 買い物リスト → チェック（外部通信 0 件）', async ({ page, context }) => {
  const ext: string[] = [];
  watchExternal(context, ext);
  await page.goto('./');

  // 1. 換算: 砂糖 大さじ 2 → 18 g
  await page.getByTestId('food-select').selectOption('satou');
  await page.getByTestId('conv-amount').fill('2');
  await expect(page.getByTestId('conv-g')).toHaveText('18 g');
  // しょうゆ 27 g → 大さじ1と1/2
  await page.getByTestId('food-select').selectOption('shouyu');
  await page.getByTestId('conv-unit').getByRole('button', { name: 'g' }).click();
  await page.getByTestId('conv-amount').fill('27');
  await expect(page.getByTestId('conv-household')).toHaveText('大さじ1と1/2');
  // 人数換算 2 → 3 人分
  await page.getByTestId('conv-mode').getByRole('button', { name: '人数' }).click();
  await page.getByTestId('people-input').fill('しょうゆ 大さじ1\n豚こま切れ肉 200g\n砂糖 小さじ1');
  await page.getByRole('button', { name: '作りたい量を減らす' }).click();
  await page.getByRole('button', { name: '作りたい量を減らす' }).click();
  await expect(page.getByTestId('people-ratio')).toContainText('×1.5');
  const out = page.getByTestId('people-out');
  await expect(out.locator('tbody tr').nth(0)).toContainText('大さじ1と1/2');
  await expect(out.locator('tbody tr').nth(1)).toContainText('300g');
  await expect(out.locator('tbody tr').nth(2)).toContainText('大さじ1/2');

  // 2. 献立の自動作成（献立番号 4321）
  await makeWeek(page, 4321);
  await expect(page.locator('.day')).toHaveCount(7);
  const s1 = await stored(page);
  expect(s1.week.seed).toBe(4321);
  expect(checkWeek(BUILTIN_RECIPES, s1.week)).toEqual([]);
  const before = await dishTitles(page);

  // 3. 3 日目だけ入れ替え
  await page.getByTestId('reroll-2').click();
  await expect(page.locator('.toast')).toContainText('入れ替えました');
  const after = await dishTitles(page);
  const s2 = await stored(page);
  expect(s2.week.days[2].main).not.toBe(s1.week.days[2].main);
  for (let i = 0; i < 7; i++) if (i !== 2) expect(s2.week.days[i]).toEqual(s1.week.days[i]);
  expect(checkWeek(BUILTIN_RECIPES, s2.week)).toEqual([]);
  expect(after).not.toEqual(before);
  // 元に戻す
  await page.locator('.toast').getByRole('button', { name: '元に戻す' }).click();
  expect(await dishTitles(page)).toEqual(before);
  await page.getByTestId('reroll-2').click();

  // 4. 買い物リスト
  await page.getByTestId('to-shop').click();
  await expect(page.getByRole('tab', { name: /買い物/ })).toHaveAttribute('aria-selected', 'true');
  const list = page.getByTestId('shop-list');
  const items = list.locator('li.shop-item');
  expect(await items.count()).toBeGreaterThan(15);
  // 売り場の見出しがあり、同じ材料は 1 行
  await expect(list.getByRole('heading', { name: /野菜/ })).toBeVisible();
  const names = await list.locator('.shop-name').allTextContents();
  expect(new Set(names).size).toBe(names.length);
  // 調味料は除かれている
  expect(names).not.toContain('しょうゆ');

  // 5. チェック
  const first = items.first();
  const name = (await first.locator('.shop-name').textContent())!;
  await first.locator('label').click();
  await expect(first.locator('input')).toBeChecked();
  await expect(page.getByTestId('shop-progress')).toContainText(`${names.length} 品中 1 品`);
  expect((await stored(page)).checked).toContain(name);

  // 家にある → 除外、戻す
  const second = items.nth(1);
  const n2 = (await second.locator('.shop-name').textContent())!;
  await second.getByRole('button', { name: `${n2}は家にある` }).click();
  await expect(list.locator(`li[data-item="${n2}"]`)).toHaveCount(0);
  await page.locator('details.excluded summary').click();
  await page.getByRole('button', { name: `${n2}をリストに戻す` }).click();
  await expect(list.locator(`li[data-item="${n2}"]`)).toHaveCount(1);

  // 買う物を足す
  await page.getByLabel('買う物を足す').fill('食パン');
  await page.getByLabel('数・量').fill('1斤');
  await page.getByRole('button', { name: '追加', exact: true }).click();
  await expect(list.locator('li[data-item="食パン"]')).toContainText('1斤');

  // 調味料を表示
  await page.getByTestId('hide-seasoning').uncheck();
  await expect(list.locator('li[data-item="しょうゆ"]')).toHaveCount(1);

  // 人数を 4 人にすると分量が増える
  const meat = list.locator('li.shop-item', { hasText: /肉/ }).first();
  const amt2 = await meat.locator('.shop-amt').textContent();
  await page.getByRole('button', { name: '人数を増やす' }).click();
  await page.getByRole('button', { name: '人数を増やす' }).click();
  await expect(meat.locator('.shop-amt')).not.toHaveText(amt2!);

  // 共有テキスト
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.evaluate(() => Object.defineProperty(navigator, 'share', { value: undefined }));
  await page.getByTestId('shop-share').click();
  await expect(page.locator('.toast')).toContainText('コピーしました');
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  expect(clip).toContain('買い物リスト（4 人分）');
  expect(clip).toContain(`☑ ${name}`);

  expect(ext).toEqual([]);
});

test('同じ献立番号なら同じ献立（再現性）・主菜/副菜/汁物ごとの入れ替え', async ({ page }) => {
  await page.goto('./');
  await makeWeek(page, 777);
  const a = await dishTitles(page);
  await page.getByTestId('make-week').click();
  await expect.poll(() => dishTitles(page)).not.toEqual(a);
  await makeWeek(page, 777);
  expect(await dishTitles(page)).toEqual(a);
  // 汁物だけ入れ替え
  const soup = page.getByTestId('soup-4');
  const t = await soup.locator('.dish-title').textContent();
  await soup.getByRole('button', { name: /を入れ替える/ }).click();
  await expect(soup.locator('.dish-title')).not.toHaveText(t!);
  await expect(page.getByTestId('main-4').locator('.dish-title')).toHaveText(a[12]);
});

test('条件: 15 分以内・作り置き・使わない主材料', async ({ page }) => {
  await page.goto('./');
  await tab(page, '献立');
  await page.getByTestId('opt-time').selectOption('15');
  await page.getByTestId('opt-tsukurioki').check();
  await page.getByRole('checkbox', { name: '魚' }).check();
  await page.getByRole('button', { name: 'この番号で作る' }).click();
  const s = await stored(page);
  expect(s.week.opts).toMatchObject({ maxTime: 15, tsukurioki: true, avoid: ['fish'] });
  expect(checkWeek(BUILTIN_RECIPES, s.week)).toEqual([]);
  const byId = new Map(BUILTIN_RECIPES.map((r) => [r.id, r]));
  for (const d of s.week.days) {
    expect(byId.get(d.main)!.time).toBeLessThanOrEqual(15);
    expect(byId.get(d.main)!.main).not.toBe('fish');
    expect(byId.get(d.side)!.keep).toBeGreaterThan(0);
  }
  await expect(page.locator('.badge', { hasText: '作り置き' }).first()).toBeVisible();
});

test('レシピ: 人数換算・自分のレシピの追加・献立に入れる・お気に入り', async ({ page }) => {
  await page.goto('./');
  await makeWeek(page, 99);
  await tab(page, 'レシピ');
  await page.getByLabel('料理名・材料でさがす').fill('しょうが焼き');
  await page.locator('[data-recipe="buta-shougayaki"] .recipe-open').click();
  const ings = page.getByTestId('recipe-ings');
  await expect(ings).toContainText('大さじ1と1/2');
  await page.getByRole('button', { name: '人数を増やす' }).click();
  await page.getByRole('button', { name: '人数を増やす' }).click();
  await expect(ings.locator('li', { hasText: '豚ロース薄切り肉' })).toContainText('400g');
  await expect(ings.locator('li', { hasText: 'しょうゆ' })).toContainText('大さじ3');
  await expect(page.getByRole('link', { name: /タイマー/ })).toHaveAttribute('href', '/bosai_site/tokei/');
  // 2 日目の主菜にする
  await page.locator('#put-day').selectOption('1');
  await page.getByRole('button', { name: '入れる' }).click();
  expect((await stored(page)).week.days[1].main).toBe('buta-shougayaki');
  // 自分のレシピ
  await page.getByTestId('add-recipe').click();
  const f = page.getByTestId('recipe-form');
  await f.getByLabel('料理名（必須）').fill('うちの鶏ハム');
  await f.getByLabel('主材料').selectOption('chicken');
  await f.getByLabel(/^材料/).fill('鶏むね肉 300g\n砂糖 小さじ1\n塩 小さじ1');
  await f.getByLabel(/^作り方/).fill('鶏肉に砂糖と塩をすりこむ\nゆでて冷ます');
  await page.getByTestId('recipe-save').click();
  const s = await stored(page);
  expect(s.myRecipes[0]).toMatchObject({ title: 'うちの鶏ハム', cat: 'main', main: 'chicken', ings: [['鶏むね肉', '300g'], ['砂糖', '小さじ1'], ['塩', '小さじ1']] });
  await page.getByLabel('料理名・材料でさがす').fill('鶏ハム');
  await expect(page.getByTestId('recipe-list').locator('li')).toHaveCount(1);
  await page.getByRole('button', { name: 'うちの鶏ハムをお気に入りにする' }).click();
  expect((await stored(page)).favorites).toContain(s.myRecipes[0].id);
});

test('冷蔵庫: 期限の近い順・使い切りのレシピ・買い物リストから在庫を除く', async ({ page }) => {
  await page.goto('./');
  await makeWeek(page, 4321);
  const s = await stored(page);
  const byId = new Map(BUILTIN_RECIPES.map((r) => [r.id, r]));
  const ingName = byId.get(s.week.days[0].main)!.ings.find(([n]) => !/しょうゆ|塩|砂糖|酒|みりん|油|こしょう/.test(n))![0];
  await tab(page, '冷蔵庫');
  for (const [n, d] of [['牛乳', '2026-12-20'], [ingName, '2026-12-08'], ['ヨーグルト', '2026-12-05']]) {
    await page.getByTestId('stock-name').fill(n);
    await page.getByTestId('stock-date').fill(d);
    await page.getByTestId('stock-add').click();
  }
  const rows = page.getByTestId('stock-list').locator('li');
  await expect(rows.nth(0)).toContainText('ヨーグルト');
  await expect(rows.nth(0)).toContainText('2 日過ぎ');
  await expect(rows.nth(1)).toContainText('あと 1 日');
  await expect(rows.nth(2)).toContainText('牛乳');
  await expect(page.locator('.ideas .tag').first()).toBeVisible();
  await page.getByTestId('keep-guide').locator('summary').click();
  await expect(page.getByTestId('keep-guide')).toContainText('安全を保証するものではありません');
  await tab(page, '買い物');
  await expect(page.getByTestId('shop-list').locator(`li[data-item="${ingName}"]`)).toHaveCount(0);
  await page.locator('details.excluded summary').click();
  await expect(page.locator('details.excluded')).toContainText(ingName);
});

test('型・レンジ・オーブンの換算', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('conv-mode').getByRole('button', { name: '型' }).click();
  await expect(page.getByTestId('mold-ratio')).toContainText('×1.36');
  await expect(page.getByTestId('mold-out')).toContainText('卵');
  await page.getByTestId('conv-mode').getByRole('button', { name: 'レンジ' }).click();
  await expect(page.getByTestId('watt-out').locator('li', { hasText: '600W' })).toContainText('1分40秒');
  await page.getByTestId('conv-mode').getByRole('button', { name: 'オーブン' }).click();
  await expect(page.getByTestId('oven-gas')).toContainText('160〜170℃');
  await expect(page.getByTestId('oven-c-out')).toContainText('177℃');
});

test('保存と復元: 再読み込みで残り、バックアップ（JSON）を書き出して別の端末に読みこめる', async ({ page, browser }) => {
  await page.goto('./');
  await makeWeek(page, 2468);
  await tab(page, '買い物');
  await page.getByTestId('shop-list').locator('li.shop-item label').first().click();
  const titles = await (async () => {
    await tab(page, '献立');
    return dishTitles(page);
  })();
  await page.reload();
  await expect(page.getByRole('tab', { name: /献立/ })).toHaveAttribute('aria-selected', 'true');
  expect(await dishTitles(page)).toEqual(titles);
  await tab(page, '設定');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup').click()]);
  expect(dl.suggestedFilename()).toMatch(/^kondate-backup-\d{4}-\d{2}-\d{2}\.json$/);
  const path = await dl.path();
  const json = JSON.parse(readFileSync(path!, 'utf8'));
  expect(json.app).toBe('kondate');
  expect(json.data.week.seed).toBe(2468);

  const ctx2 = await browser.newContext();
  const p2 = await ctx2.newPage();
  await p2.goto('./');
  await tab(p2, '設定');
  await p2.getByTestId('restore').setInputFiles(path!);
  await expect(p2.locator('.toast')).toContainText('復元しました');
  await tab(p2, '献立');
  expect(await dishTitles(p2)).toEqual(titles);
  await tab(p2, '買い物');
  await expect(p2.getByTestId('shop-list').locator('li.shop-item input').first()).toBeChecked();
  // 違うファイルは読まない
  await tab(p2, '設定');
  await p2.getByTestId('restore').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"other"}') });
  await expect(p2.locator('.toast')).toContainText('読みこめませんでした');
  await ctx2.close();
});

test('ダークモード（設定）と、テーマが再読み込み後も残る', async ({ page }) => {
  await page.goto('./');
  await tab(page, '設定');
  await page.getByTestId('theme').getByRole('button', { name: 'ダーク' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe('rgb(26, 22, 19)');
});

test('ランディングから開くと、その機能から始まる', async ({ page }) => {
  await page.goto('satou/');
  await expect(page.getByTestId('food-select')).toHaveValue('satou');
  await page.goto('komugiko/');
  await expect(page.getByTestId('food-select')).toHaveValue('hakurikiko');
  await page.goto('renji-watt/');
  await expect(page.getByTestId('watt-out')).toBeVisible();
  await page.goto('kata-size/');
  await expect(page.getByTestId('mold-ratio')).toBeVisible();
  await page.goto('ninzuu-kansan/');
  await expect(page.getByTestId('people-input')).toBeVisible();
  await page.goto('shoumi-kigen/');
  await expect(page.getByRole('tab', { name: /冷蔵庫/ })).toHaveAttribute('aria-selected', 'true');
  await page.goto('kaimono-list/');
  await expect(page.getByRole('tab', { name: /買い物/ })).toHaveAttribute('aria-selected', 'true');
  await page.goto('kondate-jidou/');
  await expect(page.locator('.day')).toHaveCount(7);
  await page.evaluate(() => localStorage.clear());
  await page.goto('tsukurioki/');
  await expect(page.locator('.day')).toHaveCount(7);
  expect((await stored(page)).week.opts.tsukurioki).toBe(true);
});

test('タブはキーボードの ←→ で切り替えられる', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('tab', { name: /換算/ }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: /献立/ })).toBeFocused();
  await expect(page.getByRole('tab', { name: /献立/ })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('End');
  await expect(page.getByRole('tab', { name: /設定/ })).toHaveAttribute('aria-selected', 'true');
});
