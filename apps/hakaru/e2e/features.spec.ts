import { readFileSync } from 'node:fs';
import { expect, test, type Page } from '@playwright/test';
import { tab, watchExternal } from './helpers.ts';

const A = (page: Page) => page.getByTestId('conv-a');
const B = (page: Page) => page.getByTestId('conv-b');

test.describe('単位換算', () => {
  test('双方向: 左に入れると右、右に入れると左（厳密・丸めの印）', async ({ page }) => {
    await page.goto('./');
    await A(page).fill('12');
    await expect(B(page)).toHaveValue('30.48');
    await expect(page.getByTestId('result')).toContainText('厳密');
    await B(page).fill('100');
    await expect(A(page)).toHaveValue('39.37007874');
    await expect(page.getByTestId('result')).toContainText('丸め');
    // 計算された側の欄に入れ直すと、そちらが入力元になる
    await A(page).fill('1');
    await expect(B(page)).toHaveValue('2.54');
  });

  test('分類・単位の切り替え、⇄ で入れかえ、すべての単位の一覧から選ぶ', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('radio', { name: '面積' }).check();
    await expect(page.locator('#unit-a')).toHaveValue('tsubo');
    await A(page).fill('30');
    await expect(B(page)).toHaveValue('99.17355372');
    await page.locator('#unit-a').selectOption('jo_kyo');
    await expect(B(page)).toHaveValue('54.7215');
    await page.getByRole('button', { name: /左右の単位を入れかえる/ }).click();
    await expect(page.locator('#unit-a')).toHaveValue('m2');
    await expect(A(page)).toHaveValue('30');
    await expect(B(page)).toHaveValue('16.44691757');
    const all = page.getByTestId('all-units');
    await expect(all.locator('tr', { hasText: '坪' })).toContainText('9.075');
    await all.getByRole('button', { name: /エーカーを結果の単位に/ }).click();
    await expect(page.locator('#unit-b')).toHaveValue('acre');
  });

  test('温度（−40 は同じ）・燃費の 0 はエラー', async ({ page }) => {
    await page.goto('./#v=convert&c=temp&f=f&t=c&x=-40');
    await expect(B(page)).toHaveValue('-40');
    await A(page).fill('350');
    await expect(B(page)).toHaveValue('176.6666667');
    await page.goto('./#v=convert&c=fuel&f=l100&t=kml&x=0');
    await expect(page.getByRole('alert')).toContainText('0 は換算できません');
  });

  test('電卓の式・全角・分数、読めない入力はエラー', async ({ page }) => {
    await page.goto('./');
    await A(page).fill('３＊４');
    await expect(page.locator('#conv-a-desc')).toHaveText('＝ 12');
    await expect(B(page)).toHaveValue('30.48');
    await A(page).fill('7 1/8');
    await expect(B(page)).toHaveValue('18.0975');
    await A(page).fill('1+');
    await expect(page.locator('#conv-a-desc')).toContainText('数として読めません');
    await expect(A(page)).toHaveAttribute('aria-invalid', 'true');
    await expect(B(page)).toHaveValue('');
  });

  test('電卓ボタン・フィートとインチ・単位の検索', async ({ page }) => {
    await page.goto('./');
    await page.getByRole('button', { name: '電卓' }).click();
    await page.getByRole('button', { name: /すべて消す/ }).click();
    for (const k of ['2', '×', '6']) await page.locator('.keypad').getByRole('button', { name: k, exact: true }).click();
    await page.locator('.keypad').getByRole('button', { name: '=', exact: true }).click();
    await expect(A(page)).toHaveValue('12');
    await expect(B(page)).toHaveValue('30.48');
    await expect(page.getByTestId('ftin-out')).toContainText('177.8 cm');
    await page.getByLabel('単位を探す').fill('ポンド');
    await page.getByRole('button', { name: /ポンド（lb）/ }).click();
    await expect(page.getByRole('radio', { name: '重さ' })).toBeChecked();
    await expect(page.locator('#unit-a')).toHaveValue('lb');
  });

  test('お気に入り: ☆ で追加・換算の上に並ぶ・再読み込み後も残る・履歴タブで外す', async ({ page }) => {
    await page.goto('./#v=convert&c=mass&f=oz&t=g&x=8');
    await expect(page.getByRole('navigation', { name: 'よく使う換算' })).toBeVisible();
    await page.getByRole('button', { name: 'お気に入り' }).click();
    await expect(page.getByRole('button', { name: 'お気に入り' })).toHaveAttribute('aria-pressed', 'true');
    const strip = page.getByRole('navigation', { name: 'お気に入りの換算' });
    await expect(strip.getByRole('button', { name: 'oz → g' })).toBeVisible();
    await page.reload();
    await expect(page.getByRole('navigation', { name: 'お気に入りの換算' }).getByRole('button', { name: 'oz → g' })).toBeVisible();
    await tab(page, '履歴');
    await page.getByRole('button', { name: /oz → g をお気に入りから/ }).click();
    await expect(page.getByText('☆ を押すと')).toBeVisible();
  });

  test('履歴: 換算すると自動で残り、押すと戻る。CSV・しぼりこみ', async ({ page }) => {
    await page.goto('./#v=convert&c=area&f=tsubo&t=m2&x=1');
    await A(page).fill('50');
    await page.waitForTimeout(1500);
    await page.getByRole('radio', { name: '重さ' }).check();
    await A(page).fill('3');
    await page.waitForTimeout(1500);
    await tab(page, '履歴');
    const list = page.getByTestId('history');
    await expect(list.locator('li')).toHaveCount(2);
    await expect(list).toContainText('50 坪 ≈ 165.2892562 m²');
    await page.getByLabel('しぼりこみ').fill('坪');
    await expect(list.locator('li')).toHaveCount(1);
    const dl = page.waitForEvent('download');
    await page.getByRole('button', { name: 'CSV を保存' }).click();
    const csv = readFileSync(await (await dl).path(), 'utf8');
    expect(csv.charCodeAt(0)).toBe(0xfeff);
    expect(csv).toContain('165.2892562');
    await list.locator('.hist-item', { hasText: '50 坪' }).click();
    await tab(page, '単位換算');
    await expect(A(page)).toHaveValue('50');
    await expect(page.getByRole('radio', { name: '面積' })).toBeChecked();
  });

  test('共有 URL: 別の端末（新しいコンテキスト）で開くと同じ換算。外部通信 0 件', async ({ page, browser }) => {
    await page.goto('./');
    await page.getByRole('radio', { name: '長さ' }).check();
    await page.locator('#unit-a').selectOption('ft');
    await B(page).fill('180');
    await page.context().grantPermissions(['clipboard-read', 'clipboard-write']);
    await page.getByRole('button', { name: 'URL をコピー' }).click();
    await expect(page.locator('.toast')).toContainText('URL をコピーしました');
    const url = page.url();
    expect(url).toContain('#v=convert&c=length&f=ft&t=cm&y=180');
    const ctx = await browser.newContext();
    const ext: string[] = [];
    watchExternal(ctx, ext);
    const p2 = await ctx.newPage();
    await p2.goto(url);
    await expect(p2.getByTestId('conv-b')).toHaveValue('180');
    await expect(p2.getByTestId('conv-a')).toHaveValue('5.905511811');
    expect(ext).toEqual([]);
    await ctx.close();
  });
});

test.describe('料理', () => {
  test('砂糖 大さじ 2 = 18 g、薄力粉 100 g = 大さじ約 11.1 杯、目安と出典', async ({ page }) => {
    await page.goto('oosaji-gram/');
    await expect(page.getByRole('tab', { name: '料理' })).toHaveAttribute('aria-selected', 'true');
    await page.locator('#cook-amt').fill('2');
    const r = page.getByTestId('cook-result');
    await expect(r.locator('[data-measure=g]')).toContainText('18');
    await expect(r.locator('[data-measure=tsp]')).toContainText('6');
    await expect(r).toContainText('女子栄養大学出版部');
    await expect(r).toContainText('目安');
    await page.locator('#ing').selectOption('flour');
    await page.getByRole('radio', { name: 'g（グラム）' }).check();
    await page.locator('#cook-amt').fill('100');
    await expect(r.locator('[data-measure=tbsp]')).toContainText('約 11.11111111');
    await page.locator('#ing').selectOption('rice');
    await expect(page.getByRole('radio', { name: '大さじ' })).toHaveCount(0);
  });
  test('オーブン: °F を入れると °C、近い行に印', async ({ page }) => {
    await page.goto('./#v=cook');
    await page.getByLabel('華氏（°F）').fill('400');
    await expect(page.getByLabel('摂氏（°C）')).toHaveValue('204.4');
    await expect(page.getByTestId('oven-table').locator('tr[aria-current=true]')).toContainText('200');
  });
});

test.describe('サイズ', () => {
  test('靴: US 9（メンズ）→ 27 cm、表記を変えても同じサイズ、近い行、範囲外', async ({ page }) => {
    await page.goto('kutsu-size/');
    const r = page.getByTestId('size-result');
    await expect(r.locator('[data-col=jp] dd')).toHaveText('27');
    await page.getByLabel('もとの表記').selectOption('eu');
    await expect(page.locator('#size-val')).toHaveValue('42.5');
    await page.getByLabel('もとの表記').selectOption('jp');
    await page.locator('#size-val').fill('26.3');
    await expect(r).toContainText('いちばん近い 26.5');
    await expect(r.locator('[data-col=us] dd')).toHaveText('8.5');
    await page.locator('#size-val').fill('40');
    await expect(page.getByTestId('size-out')).toContainText('表の範囲外');
    await expect(r.locator('dl')).toHaveCount(0);
    await page.getByRole('radio', { name: 'レディース' }).check();
    await page.getByRole('button', { name: '24', exact: true }).click();
    await expect(r.locator('[data-col=us] dd')).toHaveText('7');
  });
  test('服・指輪・帽子', async ({ page }) => {
    await page.goto('fuku-size/');
    const r = page.getByTestId('size-result');
    await expect(r.locator('[data-col=us] dd')).toHaveText('4');
    await page.getByRole('radio', { name: '指輪' }).check();
    await expect(r.locator('[data-col=us] dd')).toHaveText('5');
    await page.locator('#size-val').fill('40');
    await expect(page.getByTestId('size-out')).toContainText('範囲外');
    await page.getByRole('radio', { name: '帽子' }).check();
    await expect(r.locator('[data-col=us] dd')).toHaveText('7 1/8');
    await expect(r.locator('[data-col=jp] dd')).toHaveText('M');
  });
});

test.describe('不動産', () => {
  test('坪単価 ⇔ 平米単価・畳数 ⇔ 平米・広さの例え', async ({ page }) => {
    await page.goto('tsubo-tanka/');
    await expect(page.getByLabel('平米単価（円/m²）')).toHaveValue('302,500');
    await page.getByLabel('平米単価（円/m²）').fill('200000');
    await expect(page.getByLabel('坪単価（円/坪）')).toHaveValue('661,157');
    await page.locator('#jo').fill('6');
    await page.locator('#jt').selectOption('kyo');
    await expect(page.locator('#jo-m2')).toHaveValue('10.9443');
    await page.locator('#jo-m2').fill('9.72');
    await page.locator('#jt').selectOption('jo');
    await expect(page.locator('#jo')).toHaveValue('6');
    await page.locator('#la').fill('260.7569');
    await expect(page.getByTestId('land-out')).toContainText('テニスコート（ダブルス）1.00 個分');
    await page.getByRole('radio', { name: '坪' }).check();
    await page.locator('#la').fill('100');
    await expect(page.getByTestId('land-out')).toContainText('330.5785124 m²');
  });
});

test.describe('換算表', () => {
  test('範囲と刻みで一覧・CSV・行が多すぎるとき・印刷ボタン', async ({ page }) => {
    await page.goto('./#v=table&c=mass&f=lb&t=kg&from=100&to=200&step=10');
    const t = page.getByTestId('conv-table');
    await expect(t.locator('tbody tr')).toHaveCount(11);
    await expect(t.locator('tbody tr').first()).toContainText('45.359237');
    const dl = page.waitForEvent('download');
    await page.getByRole('button', { name: 'CSV を保存' }).click();
    const csv = readFileSync(await (await dl).path(), 'utf8');
    expect(csv).toContain('ポンド（lb）,キログラム（kg）');
    expect(csv).toContain('200,90.718474');
    await page.getByLabel('刻み').fill('0.01');
    await expect(page.getByTestId('table-err')).toContainText('行が多すぎます');
    await page.getByLabel('刻み').fill('0');
    await expect(page.getByTestId('table-err')).toContainText('0 より大きい');
    await page.getByLabel('刻み').fill('25');
    await page.getByRole('button', { name: '向きを入れかえる' }).click();
    await expect(page.getByLabel('もとの単位')).toHaveValue('kg');
    await expect(page.getByRole('button', { name: '印刷' })).toBeEnabled();
  });
  test('換算画面の「換算表へ」でいまの単位の表を開く', async ({ page }) => {
    await page.goto('./#v=convert&c=speed&f=mph&t=kmh&x=60');
    await page.getByRole('button', { name: '換算表へ' }).click();
    await expect(page.getByRole('tab', { name: /換算表/ })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByLabel('もとの単位')).toHaveValue('mph');
  });
});

test.describe('設定・キーボード・表示', () => {
  test('表示桁（小数第 2 位）とカンマ・ダークモード', async ({ page }) => {
    await page.goto('./#v=convert&c=area&f=tsubo&t=m2&x=1000');
    await expect(B(page)).toHaveValue('3,305.785124');
    await tab(page, '設定');
    await page.getByLabel('表示桁').selectOption('p2');
    await page.getByLabel(/3 桁ごとにカンマ/).uncheck();
    await page.getByRole('radio', { name: 'ダーク' }).check();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await tab(page, '単位換算');
    await expect(B(page)).toHaveValue('3305.79');
    await page.reload();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await expect(B(page)).toHaveValue('3305.79');
  });
  test('キーボード: / で入力へ、Alt+数字でタブ、S で入れかえ、? と Esc、← →', async ({ page }) => {
    await page.goto('./');
    await page.locator('body').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('/');
    await expect(A(page)).toBeFocused();
    await page.keyboard.press('Alt+3');
    await expect(page.getByRole('tab', { name: 'サイズ' })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: '不動産' })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('Alt+1');
    await page.locator('body').click({ position: { x: 5, y: 5 } });
    await page.keyboard.press('s');
    await expect(page.locator('#unit-a')).toHaveValue('cm');
    await page.keyboard.press('?');
    await expect(page.getByRole('dialog', { name: 'キーボード操作' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
  test('どのタブでも横にはみ出さない（スマホ幅も）', async ({ page }) => {
    await page.goto('./');
    for (const name of ['単位換算', '料理', 'サイズ', '不動産', '換算表', '履歴', '設定']) {
      await tab(page, name);
      const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
      expect(over, name).toBeLessThanOrEqual(0);
    }
  });
  test('全タブ・全ランディングで外部への通信 0 件', async ({ page }) => {
    test.setTimeout(60_000);
    const ext: string[] = [];
    watchExternal(page, ext);
    await page.goto('./');
    for (const name of ['料理', 'サイズ', '不動産', '換算表', '履歴', '設定']) await tab(page, name);
    for (const p of ['tsubo-heibei/', 'kutsu-size/', 'oosaji-gram/', 'ring-size/', 'terms/', 'privacy/']) await page.goto(p);
    expect(ext).toEqual([]);
  });
});
