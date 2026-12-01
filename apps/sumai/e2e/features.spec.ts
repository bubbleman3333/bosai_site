import { expect, test } from '@playwright/test';
import { SAMPLE, fillYen, seed, stored, tab, watchExternal } from './helpers.ts';

let external: string[] = [];
test.beforeEach(async ({ page }) => {
  external = [];
  watchExternal(page, external);
});
test.afterEach(() => {
  // 入力内容を含め、外部への通信は 0 件
  expect(external).toEqual([]);
});

test.describe('家賃の目安', () => {
  test('手取りから: 25% と 3 分の 1、住宅手当を足す', async ({ page }) => {
    await page.goto('./');
    await expect(page.getByRole('tab', { name: /家賃の目安/ })).toHaveAttribute('aria-selected', 'true');
    await fillYen(page, 'tedori', 210000);
    await expect(page.getByTestId('guide-yoyu')).toContainText('52,500円');
    await expect(page.getByTestId('guide-third')).toContainText('70,000円');
    await fillYen(page, 'allowance', 10000);
    await expect(page.getByTestId('guide-third')).toContainText('80,000円');
  });

  test('年収から・生活費から逆算・家賃から必要な収入・暮らす人', async ({ page }) => {
    await page.goto('./');
    await page.getByTestId('meyasu-mode').getByRole('radio', { name: '年収から' }).check();
    await fillYen(page, 'nenshu', 3600000);
    await expect(page.getByTestId('guide-n20')).toContainText('60,000円');
    await expect(page.getByTestId('guide-n25')).toContainText('75,000円');
    await expect(page.getByTestId('guide-n30')).toContainText('90,000円');

    await page.getByTestId('meyasu-mode').getByRole('radio', { name: '生活費から逆算' }).check();
    await fillYen(page, 'tedori', 200000);
    // 一人暮らしの初期値: 生活費 110,000 円・貯金 10% = 20,000 円
    await expect(page.getByTestId('living-rest')).toHaveText('70,000円');
    await fillYen(page, 'lv-food', 30000);
    await expect(page.getByTestId('living-rest')).toHaveText('80,000円');
    await page.getByTestId('household').getByRole('radio', { name: '二人暮らし' }).check();
    await expect(page.getByTestId('lv-food')).toHaveValue('65,000');
    // 二人暮らしの初期値: 生活費 168,000 円
    await expect(page.getByTestId('living-rest')).toHaveText('12,000円');
    await fillYen(page, 'lv-fun', 50000);
    await expect(page.getByTestId('living-rest')).toHaveText('足りません');

    await page.getByTestId('meyasu-mode').getByRole('radio', { name: '家賃から必要な収入' }).check();
    await fillYen(page, 'target', 70000);
    await expect(page.getByTestId('need-tedori')).toHaveText('210,000円');
    await expect(page.getByTestId('need-nenshu')).toHaveText('2,520,000円');
    // 入力は端末に残る
    await page.reload();
    await expect(page.getByTestId('target')).toHaveValue('70,000');
  });
});

test.describe('初期費用', () => {
  test('内訳と合計・日割り（実日数）・仲介手数料の上限・ヒント', async ({ page }) => {
    await page.goto('./');
    await tab(page, '初期費用');
    await expect(page.getByText('家賃を入れると、初期費用の合計と内訳が出ます。')).toBeVisible();
    await fillYen(page, 'b-rent', 80000);
    await fillYen(page, 'b-kanri', 5000);
    await page.getByTestId('b-movein').fill('2027-03-15');
    await expect(page.getByTestId('hiwari-line')).toContainText('85,000円 × 17 日 ÷ 31 日 = 46,612円');
    const bd = page.getByTestId('breakdown');
    await expect(bd.locator('[data-line=chukai] td')).toHaveText('88,000円');
    await expect(bd.locator('[data-line=hosho] td')).toHaveText('42,500円');
    await expect(page.getByTestId('shoki-total')).toHaveText('458,612円');
    await expect(page.getByTestId('hints')).toContainText('0.5 か月分＋税');
    // 0.5 か月にすると 44,000 円
    await page.getByTestId('b-chukai').selectOption('half');
    await expect(bd.locator('[data-line=chukai] td')).toHaveText('44,000円');
    await expect(page.getByTestId('hints')).not.toContainText('0.5 か月分＋税');
    // 金額で入れて上限を超えると注意（境界: 88,000 円はちょうど上限）
    await page.getByTestId('b-chukai').selectOption('yen');
    await fillYen(page, 'b-chukai-yen', 88000);
    await expect(page.getByText('上限（家賃 1 か月分＋消費税 = 88,000円）を超えています')).toHaveCount(0);
    await fillYen(page, 'b-chukai-yen', 88001);
    await expect(page.getByText('上限（家賃 1 か月分＋消費税 = 88,000円）を超えています')).toBeVisible();
  });

  test('うるう年の 2 月・30 日で割る・1 日入居・前家賃なし・フリーレント', async ({ page }) => {
    await page.goto('./');
    await tab(page, '初期費用');
    await fillYen(page, 'b-rent', 87000);
    await page.getByTestId('b-movein').fill('2028-02-15');
    await expect(page.getByTestId('hiwari-line')).toContainText('× 15 日 ÷ 29 日 = 45,000円');
    await page.getByTestId('b-movein').fill('2027-02-15');
    await expect(page.getByTestId('hiwari-line')).toContainText('× 14 日 ÷ 28 日 = 43,500円');
    await page.getByTestId('b-hiwari').selectOption('d30');
    await expect(page.getByTestId('hiwari-line')).toContainText('÷ 30 日 = 40,600円');
    await page.getByTestId('b-movein').fill('2027-04-01');
    await expect(page.getByTestId('hiwari-line')).toContainText('1 日入居なので');
    await page.getByTestId('b-mae').uncheck();
    await expect(page.getByTestId('breakdown').locator('[data-line=mae]')).toHaveCount(0);
    await fillYen(page, 'b-free', 1);
    await expect(page.getByTestId('breakdown').locator('[data-line=free] td')).toHaveText('−87,000円');
  });

  test('比較表に保存 → 比較（総額・いちばん安い・年数で逆転）→ 編集・並べ替え・削除と元に戻す', async ({ page }) => {
    await page.goto('./');
    await tab(page, '初期費用');
    await page.getByTestId('b-name').fill('A 敷礼 2 か月');
    await fillYen(page, 'b-rent', 70000);
    await page.getByTestId('b-shiki').selectOption('20');
    await page.getByTestId('b-reikin').selectOption('20');
    await page.getByTestId('save').click();
    await expect(page.getByText('「A 敷礼 2 か月」を比較表に保存しました')).toBeVisible();
    await page.getByTestId('new').click();
    await page.getByTestId('b-name').fill('B 敷礼なし');
    await fillYen(page, 'b-rent', 74000);
    await page.getByTestId('b-shiki').selectOption('0');
    await page.getByTestId('b-reikin').selectOption('0');
    await page.getByTestId('save').click();
    await expect(page.getByRole('tab', { name: /物件の比較/ })).toContainText('2');

    await tab(page, '物件の比較');
    const t = page.getByTestId('compare');
    await expect(t.locator('thead th')).toHaveCount(3);
    await page.getByTestId('years').selectOption('1');
    await expect(t.locator('thead th.best')).toContainText('B 敷礼なし');
    await page.getByTestId('years').selectOption('10');
    await expect(t.locator('thead th.best')).toContainText('A 敷礼 2 か月');
    await expect(page.getByTestId('compare-summary')).toContainText('か月');
    // 表は枠の中で横スクロールし、ページ全体は横にはみ出さない
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
    // 並べ替え
    await page.getByRole('button', { name: 'B 敷礼なしを左へ' }).click();
    await expect(t.locator('thead th').nth(1)).toContainText('B 敷礼なし');
    // 削除と元に戻す
    await page.getByRole('button', { name: 'A 敷礼 2 か月を消す' }).click();
    await expect(t.locator('thead th')).toHaveCount(2);
    await page.getByRole('button', { name: '元に戻す' }).click();
    await expect(t.locator('thead th')).toHaveCount(3);
    // 編集で初期費用の画面へ
    await page.getByRole('button', { name: 'A 敷礼 2 か月を編集' }).click();
    await expect(page.getByRole('tab', { name: /初期費用/ })).toHaveAttribute('aria-selected', 'true');
    await expect(page.getByTestId('b-name')).toHaveValue('A 敷礼 2 か月');
    await expect(page.getByTestId('save')).toHaveText('上書き保存');
    const d = await stored(page);
    expect(d.list.map((b: { name: string }) => b.name)).toEqual(['B 敷礼なし', 'A 敷礼 2 か月']);
    expect(d.years).toBe(10);
  });

  test('共有 URL: 条件だけを URL にし、別の端末（コンテキスト）で開ける。メモは含めない', async ({ page, browser }) => {
    await page.goto('./');
    await tab(page, '初期費用');
    await page.getByTestId('b-name').fill('駅前ハイツ 201');
    await fillYen(page, 'b-rent', 78000);
    await fillYen(page, 'b-kanri', 4000);
    await page.getByTestId('b-movein').fill('2027-03-20');
    await page.getByTestId('b-memo').fill('ひみつのメモ');
    const total = await page.getByTestId('shoki-total').textContent();
    await page.getByTestId('share').click();
    const url = await page.getByTestId('share-url').inputValue();
    expect(url).toMatch(/^http:\/\/localhost:\d+\/bosai_site\/sumai\/\?b=[\w-]+$/);
    expect(decodeURIComponent(url)).not.toContain('ひみつ');

    const ctx2 = await browser.newContext();
    const other: string[] = [];
    watchExternal(ctx2, other);
    const p2 = await ctx2.newPage();
    await p2.goto(url);
    await expect(p2.getByRole('tab', { name: /初期費用/ })).toHaveAttribute('aria-selected', 'true');
    await expect(p2.getByText('共有された物件の条件を表示しています')).toBeVisible();
    await expect(p2.getByTestId('b-name')).toHaveValue('駅前ハイツ 201');
    await expect(p2.getByTestId('b-memo')).toHaveValue('');
    await expect(p2.getByTestId('shoki-total')).toHaveText(total!);
    // URL から ?b= を外す（再読み込みで上書きしない）
    expect(new URL(p2.url()).search).toBe('');
    await p2.getByTestId('save').click();
    expect((await stored(p2)).list[0].name).toBe('駅前ハイツ 201');
    expect(other).toEqual([]);
    await ctx2.close();
  });

  test('壊れた共有 URL でも動く', async ({ page }) => {
    await page.goto('./?b=!!broken');
    await expect(page.getByRole('tab', { name: /家賃の目安/ })).toHaveAttribute('aria-selected', 'true');
  });
});

test('引っ越し費用: 繁忙期と通常期、全体の予算', async ({ page }) => {
  await seed(page, SAMPLE);
  await page.goto('./');
  await tab(page, '引っ越し');
  // 既定: 単身・同じ市区町村・荷物ふつう・4 月（繁忙期）
  await expect(page.getByTestId('moving-range')).toHaveText('39,000円 〜 110,000円');
  await page.getByTestId('month').selectOption('6');
  await expect(page.getByTestId('moving-range')).toHaveText('30,000円 〜 55,000円');
  await page.getByTestId('people').getByRole('radio', { name: '2 人' }).check();
  await page.getByTestId('distance').selectOption('d200');
  await expect(page.getByTestId('moving-range')).toHaveText('85,000円 〜 160,000円');
  await page.getByTestId('load').getByRole('radio', { name: '少なめ' }).check();
  await expect(page.getByTestId('moving-range')).toHaveText('68,000円 〜 128,000円');
  // 全体の予算 = 初期費用（入力中の物件）＋ 料金の上限 ＋ 家具家電
  await page.getByTestId('src').selectOption('c');
  await fillYen(page, 'furniture', 100000);
  const t = await page.getByTestId('move-breakdown').locator('tbody td').first().textContent();
  const init = Number(t!.replace(/[^\d]/g, ''));
  await expect(page.getByTestId('move-total')).toHaveText(`${(init + 128000 + 100000).toLocaleString('ja-JP')}円`);
  await expect(page.getByRole('link', { name: /日付・期限の計算/ })).toHaveAttribute('href', '/bosai_site/hizuke/kigen/');
});

test('更新・退去: 住み続ける総額・住み替えの比較・退去費用の経過年数', async ({ page }) => {
  await seed(page, SAMPLE);
  await page.goto('./');
  await tab(page, '更新・退去');
  await fillYen(page, 'c-rent', 90000);
  await fillYen(page, 'c-kanri', 5000);
  await page.getByTestId('c-next').selectOption('6');
  // 4 年: 家賃 95,000 × 48 ＋ 更新 2 回（90,000 ＋ 火災保険 20,000）＋ 保証 3 回 10,000
  await expect(page.getByTestId('stay-total')).toHaveText(`${(95000 * 48 + 2 * 110000 + 30000).toLocaleString('ja-JP')}円`);
  await page.getByTestId('c-target').selectOption('c');
  await expect(page.getByTestId('sumikae-verdict')).toContainText('月額が 15,000円 下がるので');
  await expect(page.getByTestId('sumikae-verdict')).toContainText('か月で取り戻せます');

  await page.getByTestId('lived').selectOption('36');
  await fillYen(page, 't-cloth', 60000);
  await expect(page.getByTestId('share-cloth')).toHaveText('30,000円');
  await page.getByTestId('lived').selectOption('72');
  await expect(page.getByTestId('share-cloth')).toHaveText('1円');
  await fillYen(page, 't-other', 20000);
  await fillYen(page, 't-cleaning', 30000);
  await expect(page.getByTestId('taikyo-total')).toHaveText('50,001円');
  await fillYen(page, 't-shiki', 78000);
  await expect(page.getByTestId('shiki-back')).toHaveText('27,999円');
  await expect(page.locator('#taikyo')).toContainText('原状回復をめぐるトラブルとガイドライン');
});

test('キーボード: 数字キーと矢印キーで画面を切り替え、Tab で入力できる', async ({ page }) => {
  await seed(page, SAMPLE);
  await page.goto('./');
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('3');
  await expect(page.getByRole('tab', { name: /物件の比較/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: /物件の比較/ })).toBeFocused();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: /引っ越し/ })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('End');
  await expect(page.getByRole('tab', { name: /更新・退去/ })).toBeFocused();
  await page.keyboard.press('Home');
  await expect(page.getByRole('tab', { name: /家賃の目安/ })).toHaveAttribute('aria-selected', 'true');
  // 入力欄の中では数字キーで画面が変わらない
  await page.getByTestId('tedori').focus();
  await page.keyboard.type('2');
  await expect(page.getByRole('tab', { name: /家賃の目安/ })).toHaveAttribute('aria-selected', 'true');
});

test('ダークモードの切り替えと保存・印刷', async ({ page }) => {
  await seed(page, SAMPLE);
  await page.goto('./');
  await page.getByTestId('theme').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByTestId('theme').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await page.getByTestId('theme').click();
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /./);
  await page.evaluate(() => {
    (window as unknown as { printed: number }).printed = 0;
    window.print = () => void ((window as unknown as { printed: number }).printed += 1);
  });
  await tab(page, '物件の比較');
  await page.getByRole('button', { name: '印刷' }).click();
  expect(await page.evaluate(() => (window as unknown as { printed: number }).printed)).toBe(1);
  await page.emulateMedia({ media: 'print' });
  await expect(page.locator('.tabs')).toBeHidden();
  await expect(page.getByTestId('compare')).toBeVisible();
});

test('計算の前提と出典を表示する', async ({ page }) => {
  await page.goto('./');
  await page.locator('#basis summary').click();
  await expect(page.locator('#basis')).toContainText('宅地建物取引業者が宅地又は建物の売買等に関して受けることができる報酬の額');
  await expect(page.locator('#basis')).toContainText('一般的な目安');
  await expect(page.locator('#basis')).toContainText('要確認');
});
