import { expect, test, type Page } from '@playwright/test';
import { NOW, data, seed, stored, tab, watchExternal } from './helpers.ts';

const ext: string[] = [];
test.beforeEach(async ({ page }) => {
  ext.length = 0;
  watchExternal(page, ext);
  await page.clock.install({ time: NOW });
});
test.afterEach(() => expect(ext, '外部への通信').toEqual([]));

const key = (page: Page, k: string) => page.locator(`.keypad [data-key="${k}"]`).click();
const cat = (page: Page, id: string) => page.getByTestId('cats').locator(`[data-cat="${id}"]`).click();
const entries = async (page: Page) => (await stored(page)).books[0].entries;

test('3 タップで記帳（金額 → カテゴリ）・取り消し・連続記録とバッジ', async ({ page }) => {
  await page.goto('./');
  await expect(page.getByTestId('nudge')).toContainText('ようこそ');
  let taps = 0;
  await key(page, '5');
  taps++;
  await key(page, '00');
  taps++;
  await cat(page, 'food');
  taps++;
  expect(taps).toBe(3);
  await expect(page.getByTestId('toast')).toContainText('食費 500円 を記録しました');
  const list = await entries(page);
  expect(list).toHaveLength(1);
  expect(list[0]).toMatchObject({ date: '2026-12-11', amount: 500, cat: 'food', kind: 'expense', pay: 'cash' });
  await expect(page.getByTestId('amount')).toHaveValue('');
  await expect(page.getByTestId('spent')).toHaveText('500円');
  await expect(page.getByTestId('recent')).toContainText('食費');
  await expect(page.getByTestId('streak')).toContainText('1 日連続');
  await expect(page.locator('[data-badge="first"]')).toHaveClass(/on/);

  // 取り消し
  await key(page, '1');
  await key(page, '2');
  await key(page, '0');
  await cat(page, 'transport');
  await page.getByTestId('toast').getByRole('button', { name: '取り消す' }).click();
  expect(await entries(page)).toHaveLength(1);
});

test('電卓（300+450）・金額なしでカテゴリを押すと案内・キーボード入力・メモと支払方法・日付', async ({ page }) => {
  await page.goto('./');
  await cat(page, 'food');
  await expect(page.locator('#amount-hint')).toHaveText('先に金額を入れてください');
  for (const k of ['3', '00', '+', '4', '5', '0']) await key(page, k);
  await expect(page.locator('#amount-hint')).toHaveText('= 750円');
  await page.getByRole('button', { name: '＝ 計算' }).click();
  await expect(page.getByTestId('amount')).toHaveValue('750');
  await page.locator('summary', { hasText: 'メモ・支払方法' }).click();
  await page.locator('#memo').fill('ランチ');
  await page.getByRole('radiogroup', { name: '支払方法' }).getByRole('radio', { name: '電子マネー' }).click();
  await page.getByRole('button', { name: '昨日', exact: true }).click();
  await cat(page, 'eatout');
  expect((await entries(page))[0]).toMatchObject({ amount: 750, cat: 'eatout', memo: 'ランチ', pay: 'emoney', date: '2026-12-10' });

  // キーボードで（入力欄の外）
  await page.locator('h1').click();
  await page.keyboard.type('198*3');
  await page.keyboard.press('Enter');
  await expect(page.getByTestId('amount')).toHaveValue('594');
  await cat(page, 'daily');
  expect((await entries(page))[1]).toMatchObject({ amount: 594, date: '2026-12-11' });

  // 収入
  await page.getByTestId('kind-income').click();
  for (const k of ['2', '5', '00', '00']) await key(page, k);
  await cat(page, 'salary');
  expect((await entries(page))[2]).toMatchObject({ amount: 250000, kind: 'income', cat: 'salary' });
});

test('よく使う項目・前回と同じ・記録の修正と削除', async ({ page }) => {
  await seed(page, data({ entries: [{ date: '2026-12-01', amount: 150, cat: 'food', memo: 'コーヒー' }, { date: '2026-12-02', amount: 150, cat: 'food', memo: 'コーヒー' }] }));
  await page.goto('./');
  await page.getByRole('button', { name: /よく使う・2回.*コーヒー 150円/ }).click();
  await page.getByTestId('same-as-last').click();
  const list = await entries(page);
  expect(list).toHaveLength(4);
  expect(list.slice(2).map((e: { memo: string; date: string }) => `${e.memo}@${e.date}`)).toEqual(['コーヒー@2026-12-11', 'コーヒー@2026-12-11']);

  await page.getByTestId('recent').getByRole('button').first().click();
  const dlg = page.getByRole('dialog', { name: '記録を直す' });
  await dlg.getByLabel('金額（円）').fill('180');
  await dlg.getByRole('button', { name: '保存' }).click();
  await expect(dlg).toHaveCount(0);
  expect((await entries(page)).filter((e: { amount: number }) => e.amount === 180)).toHaveLength(1);
  await page.getByTestId('recent').getByRole('button').first().click();
  await page.getByRole('dialog').getByRole('button', { name: '削除' }).click();
  expect(await entries(page)).toHaveLength(3);
  await page.getByTestId('toast').getByRole('button', { name: '元に戻す' }).click();
  expect(await entries(page)).toHaveLength(4);
});

test('予算: 残り・1日あたり・使いすぎの色・カテゴリ別・給料日始まり', async ({ page }) => {
  await seed(page, data({ entries: [{ date: '2026-12-01', amount: 30000, cat: 'food' }, { date: '2026-12-05', amount: 20000, cat: 'fun' }, { date: '2026-11-30', amount: 9999, cat: 'food' }] }));
  await page.goto('./');
  await tab(page, '予算');
  await page.getByTestId('budget-input').fill('150000');
  await page.getByTestId('budget-input').blur();
  const sum = page.getByTestId('summary');
  await expect(sum.getByTestId('remaining')).toHaveText('100,000円');
  // 残り 100,000 ÷ 21 日（12/11〜12/31）
  await expect(sum.getByTestId('per-day')).toHaveText('4,761円');
  await expect(sum).toHaveClass(/lv-ok/);
  // 食費の予算 25,000 → 使いすぎ
  await page.locator('#cb-food').fill('25000');
  await page.locator('#cb-food').blur();
  const food = page.getByTestId('cat-budgets').locator('[data-cat="food"]');
  await expect(food).toHaveClass(/lv-over/);
  await expect(food).toContainText('使いすぎ');
  await expect(food).toContainText('5,000円 超過');
  // 趣味 22,000 → 注意（80% 以上）
  await page.locator('#cb-fun').fill('22000');
  await page.locator('#cb-fun').blur();
  await expect(page.getByTestId('cat-budgets').locator('[data-cat="fun"]')).toContainText('注意');
  // 予算 55,000 → 全体も使いすぎ
  await page.getByTestId('budget-input').fill('55000');
  await page.getByTestId('budget-input').blur();
  await expect(sum).toHaveClass(/lv-warn|lv-over/);
  await page.getByTestId('budget-input').fill('45000');
  await page.getByTestId('budget-input').blur();
  await expect(sum).toHaveClass(/lv-over/);
  await expect(sum.getByTestId('remaining')).toHaveText('−5,000円');

  // 給料日 25 日始まり: 11/25〜12/24 → 11/30 の 9,999 円も入る
  await page.getByTestId('month-start').selectOption('25');
  await expect(sum).toContainText('2026年11月25日〜12月24日');
  await expect(sum).toContainText('あと 14 日');
  await expect(sum.getByTestId('remaining')).toHaveText('−14,999円');
  await tab(page, '記帳');
  await expect(page.getByTestId('spent')).toHaveText('59,999円');
});

test('グラフ: カテゴリ別・前月比・固定費と変動費・貯金率・年', async ({ page }) => {
  await seed(
    page,
    data({
      entries: [
        { date: '2026-12-01', amount: 80000, cat: 'rent' },
        { date: '2026-12-02', amount: 6000, cat: 'phone' },
        { date: '2026-12-03', amount: 30000, cat: 'food' },
        { date: '2026-12-04', amount: 200000, cat: 'salary', kind: 'income' },
        { date: '2026-11-03', amount: 20000, cat: 'food' },
        { date: '2026-03-03', amount: 5000, cat: 'food' },
      ],
    }),
  );
  await page.goto('./');
  await tab(page, 'グラフ');
  await expect(page.getByTestId('g-spent')).toHaveText('116,000円');
  await expect(page.getByTestId('g-rate')).toHaveText('42%');
  await expect(page.getByTestId('g-fixed')).toHaveText('86,000円');
  const t = page.getByTestId('cat-table');
  await expect(t.locator('tbody tr').first()).toContainText('住居');
  await expect(t.locator('tr', { hasText: '食費' })).toContainText('前月比 +10,000円（+50%）');
  await expect(page.locator('svg.donut')).toHaveAttribute('aria-label', /住居 69%/);
  await expect(page.getByTestId('fixed-table')).toContainText('1,032,000円');
  await page.getByRole('button', { name: '前の月' }).click();
  await expect(page.getByTestId('g-spent')).toHaveText('20,000円');
  await page.getByTestId('mode-year').click();
  await expect(page.getByTestId('y-spent')).toHaveText('141,000円');
});

test('カレンダー: 日ごとの支出・日付で絞り込み・さがす', async ({ page }) => {
  await seed(page, data({ entries: [{ date: '2026-12-03', amount: 1200, cat: 'food', memo: 'パン' }, { date: '2026-12-03', amount: 800, cat: 'daily' }, { date: '2026-12-09', amount: 15000, cat: 'fun', memo: '映画' }] }));
  await page.goto('calendar/');
  await expect(page.getByRole('tab', { name: 'カレンダー' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByTestId('list-spent')).toHaveText('17,000円');
  const d3 = page.locator('[data-day="2026-12-03"]');
  await expect(d3).toContainText('2,000');
  await expect(page.locator('[data-day="2026-12-09"]')).toContainText('1.5万');
  await d3.click();
  await expect(page.getByRole('heading', { name: '12/3（木）の記録' })).toBeVisible();
  await expect(page.locator('.view-list .entry')).toHaveCount(2);
  await page.getByRole('button', { name: '月全体を見る' }).click();
  await page.getByLabel('さがす（メモ・カテゴリ・金額）').fill('映画');
  await expect(page.locator('.view-list .entry')).toHaveCount(1);
  await page.getByRole('button', { name: '前の月' }).click();
  await expect(page.getByRole('heading', { name: '2026年11月' })).toBeVisible();
});

test('定期: 登録すると今日の分まで自動で追加、日付が進むと次の分も', async ({ page }) => {
  await page.goto('./');
  await tab(page, '設定');
  await page.getByTestId('add-recurring').click();
  const dlg = page.getByRole('dialog');
  await dlg.getByLabel('名前（例: 家賃・スマホ代・給料）').fill('家賃');
  await dlg.getByLabel('金額（円）').fill('80000');
  await dlg.getByLabel('日', { exact: true }).selectOption('27');
  await dlg.getByLabel('いつから').fill('2026-10-01');
  await dlg.getByRole('button', { name: '保存' }).click();
  await expect(page.getByTestId('toast')).toContainText('2 件を追加');
  await expect(page.getByTestId('recurring-list')).toContainText('次は 12/27（日）');
  let list = await entries(page);
  expect(list.map((e: { date: string }) => e.date)).toEqual(['2026-10-27', '2026-11-27']);
  // 12/28 に開く → 12/27 の分が増える。二重にはならない
  await page.clock.setFixedTime(new Date('2026-12-28T09:00:00+09:00'));
  await page.reload();
  await page.reload();
  list = await entries(page);
  expect(list.map((e: { date: string }) => e.date)).toEqual(['2026-10-27', '2026-11-27', '2026-12-27']);
  await expect(page.getByTestId('spent')).toHaveText('80,000円');
  await expect(page.locator('[data-badge="recurring"]')).toHaveClass(/on/);
});

test('クレジットカード: 締め日・引き落とし日と金額', async ({ page }) => {
  await page.goto('kurejitto/');
  await page.getByTestId('add-card').click();
  const dlg = page.getByRole('dialog');
  await dlg.getByLabel('カードの名前（例: いつものカード）').fill('いつものカード');
  await dlg.getByLabel('締め日').selectOption('31');
  await dlg.getByLabel('引き落とし日').selectOption('27');
  await dlg.getByRole('button', { name: '保存' }).click();
  await tab(page, '記帳');
  await page.locator('summary', { hasText: 'メモ・支払方法' }).click();
  await page.getByRole('radiogroup', { name: '支払方法' }).getByRole('radio', { name: 'カード' }).click();
  await key(page, '3');
  await key(page, '00');
  await key(page, '0');
  await cat(page, 'fun');
  expect((await entries(page))[0]).toMatchObject({ pay: 'card', amount: 3000 });
  await tab(page, '設定');
  const st = page.getByTestId('statement');
  await expect(st.first()).toContainText('12/27（日） 引き落とし 0円');
  await expect(st.nth(1)).toContainText('1/27（水） 引き落とし 3,000円');
});

test('CSV: カードの明細を取り込み、重複は外す。書き出しもできる', async ({ page }) => {
  await seed(page, data({ entries: [{ date: '2026-11-02', amount: 598, cat: 'food' }] }));
  await page.goto('csv-torikomi/');
  const csv = 'ご利用日,ご利用店名,ご利用金額\r\n2026/11/02,セブン－イレブン,598\r\n2026/11/03,NETFLIX.COM,1590\r\n2026/11/04,スターバックス,650\r\n';
  await page.getByTestId('csv-file').setInputFiles({ name: 'meisai.csv', mimeType: 'text/csv', buffer: Buffer.from(csv, 'utf8') });
  const pv = page.getByTestId('csv-preview');
  await expect(pv.locator('tbody tr')).toHaveCount(3);
  await expect(pv.locator('tbody tr').first()).toContainText('重複?');
  await expect(pv.locator('tbody tr').first().getByRole('checkbox')).not.toBeChecked();
  await expect(pv.locator('tbody tr').nth(1).getByRole('combobox')).toHaveValue('subsc');
  await expect(pv.locator('tbody tr').nth(2).getByRole('combobox')).toHaveValue('eatout');
  await pv.locator('tbody tr').nth(2).getByRole('combobox').selectOption('food');
  await page.getByTestId('csv-import').click();
  await expect(page.getByTestId('toast')).toContainText('2 件を取り込みました');
  const list = await entries(page);
  expect(list.map((e: { cat: string; amount: number; pay: string; src?: string }) => `${e.cat}:${e.amount}:${e.pay}:${e.src ?? ''}`)).toEqual(['food:598:cash:', 'subsc:1590:card:csv', 'food:650:card:csv']);

  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('csv-export').click()]);
  const text = await (await dl.createReadStream()).toArray().then((c) => Buffer.concat(c).toString('utf8'));
  expect(text.charCodeAt(0)).toBe(0xfeff);
  expect(text).toContain('日付,種類,カテゴリ,金額,支払方法,カード,メモ');
  expect(text).toContain('2026/11/03,支出,サブスク,1590,カード,,NETFLIX.COM');
});

test('CSV: Shift_JIS の銀行明細を読める', async ({ page }) => {
  await page.goto('csv-torikomi/');
  // 「日付,摘要,お引出し\n2026/11/27,家賃,80000\n」の Shift_JIS
  const head = [0x93, 0xfa, 0x95, 0x74, 0x2c, 0x93, 0x45, 0x97, 0x76, 0x2c, 0x82, 0xa8, 0x88, 0xf8, 0x8f, 0x6f, 0x82, 0xb5, 0x0a];
  const row = [...Buffer.from('2026/11/27,'), 0x89, 0xc6, 0x92, 0xc0, ...Buffer.from(',80000\n')];
  await page.getByRole('radiogroup', { name: '支払方法' }).getByRole('radio', { name: '口座' }).click();
  await page.getByTestId('csv-file').setInputFiles({ name: 'bank.csv', mimeType: 'text/csv', buffer: Buffer.from([...head, ...row]) });
  const pv = page.getByTestId('csv-preview');
  await expect(pv.locator('tbody tr')).toHaveCount(1);
  await expect(pv).toContainText('家賃');
  await expect(pv.getByRole('combobox')).toHaveValue('rent');
});

test('バックアップと復元（別の端末に移す）', async ({ page, browser }) => {
  await seed(page, data({ entries: [{ date: '2026-12-01', amount: 1234, cat: 'food', memo: 'バックアップ' }], settings: { budget: 99000 } }));
  await page.goto('./');
  await tab(page, '設定');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('backup').click()]);
  expect(dl.suggestedFilename()).toBe('kakeibo-backup-2026-12-11.json');
  const file = await dl.path();
  await expect(page.locator('[data-badge="backup"]')).toHaveCount(0); // 設定画面にはバッジは出ない
  expect((await stored(page)).habit.lastBackup).toBe('2026-12-11');

  // 別の端末（新しいコンテキスト）で復元
  const ctx = await browser.newContext();
  const p2 = await ctx.newPage();
  const ext2: string[] = [];
  watchExternal(p2, ext2);
  await p2.goto('./');
  await tab(p2, '設定');
  await p2.getByTestId('restore-file').setInputFiles({ name: 'x.json', mimeType: 'application/json', buffer: Buffer.from('{"hello":1}') });
  await expect(p2.getByRole('alert')).toContainText('Kakeibo のバックアップではない');
  await p2.getByTestId('restore-file').setInputFiles(file!);
  await expect(p2.getByRole('dialog')).toContainText('記録 1 件に置き換えます');
  await p2.getByTestId('restore-ok').click();
  await tab(p2, '記帳');
  await expect(p2.getByTestId('recent')).toContainText('バックアップ');
  await tab(p2, '予算');
  await expect(p2.getByTestId('budget-input')).toHaveValue('99,000');
  expect(ext2).toEqual([]);
  await ctx.close();
});

test('複数の家計簿（自分・家族）を作って切り替える', async ({ page }) => {
  await page.goto('fuufu/');
  await page.getByLabel('新しい家計簿の名前').fill('家族の生活費');
  await page.getByTestId('add-book').click();
  await expect(page.getByLabel('家計簿', { exact: true })).toHaveValue(/b/);
  await tab(page, '記帳');
  await key(page, '9');
  await key(page, '00');
  await cat(page, 'food');
  await page.getByLabel('家計簿', { exact: true }).selectOption({ label: 'わたしの家計簿' });
  await expect(page.getByTestId('spent')).toHaveText('0円');
  await page.getByLabel('家計簿', { exact: true }).selectOption({ label: '家族の生活費' });
  await expect(page.getByTestId('spent')).toHaveText('900円');
  const s = await stored(page);
  expect(s.books.map((b: { name: string; entries: unknown[] }) => `${b.name}:${b.entries.length}`)).toEqual(['わたしの家計簿:0', '家族の生活費:1']);
});

test('パスコード（端末内の簡易ロック）とダークモード', async ({ page }) => {
  await page.goto('./');
  await tab(page, '設定');
  await page.getByLabel('パスコード（数字 4〜8 桁）').fill('2468');
  await page.getByLabel('もう一度').fill('2468');
  await page.getByRole('button', { name: '設定する' }).click();
  await page.locator('[data-theme-btn="dark"]').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.getByRole('heading', { name: /パスコードを入れてください/ })).toBeVisible();
  await expect(page.getByRole('tab')).toHaveCount(0);
  await page.getByLabel('パスコード', { exact: true }).fill('1111');
  await page.getByRole('button', { name: '開く' }).click();
  await expect(page.getByRole('alert')).toHaveText('パスコードが違います');
  await page.getByLabel('パスコード', { exact: true }).fill('2468');
  await page.getByRole('button', { name: '開く' }).click();
  await expect(page.getByRole('tab', { name: '記帳' })).toBeVisible();
  expect(JSON.stringify(await stored(page))).not.toContain('2468');
});

test('つけ忘れの案内（おかえりなさい）・今日は支出なしで連続記録', async ({ page }) => {
  await seed(page, data({ entries: [{ date: '2026-12-01', amount: 100, cat: 'food' }], days: ['2026-12-01'] }));
  await page.goto('./');
  await expect(page.getByTestId('nudge')).toContainText('おかえりなさい。10日ぶりです');
  await page.getByTestId('no-spend').click();
  await expect(page.getByTestId('nudge')).toHaveCount(0);
  await expect(page.getByTestId('streak')).toContainText('1 日連続');
  expect((await stored(page)).habit.days).toEqual(['2026-12-01', '2026-12-11']);
});

test('連続記録 7 日のバッジ・昨日まで続いていれば途切れない', async ({ page }) => {
  const days = Array.from({ length: 7 }, (_, i) => `2026-12-${String(4 + i).padStart(2, '0')}`);
  await seed(page, data({ entries: [{ date: '2026-12-04', amount: 100, cat: 'food' }], days }));
  await page.goto('tsuzukeru-kotsu/');
  await expect(page.getByTestId('streak')).toContainText('7 日連続');
  await expect(page.getByTestId('nudge')).toContainText('昨日の分');
  await expect(page.locator('[data-badge="streak7"]')).toHaveClass(/on/);
  await expect(page.locator('#habit')).toBeInViewport();
});

test('月末のふりかえり: 使いすぎたカテゴリと来月の予算の提案', async ({ page }) => {
  await seed(
    page,
    data({
      entries: [
        { date: '2026-09-05', amount: 30000, cat: 'food' },
        { date: '2026-10-05', amount: 36000, cat: 'food' },
        { date: '2026-11-05', amount: 33500, cat: 'food' },
        { date: '2026-11-06', amount: 4000, cat: 'fun' },
      ],
      settings: { budget: 30000, catBudget: { food: 25000 } },
    }),
  );
  await page.clock.setSystemTime(new Date('2026-12-03T10:00:00+09:00'));
  await page.goto('./');
  await page.getByTestId('review-nudge').getByRole('button', { name: '先月をふりかえる' }).click();
  const r = page.getByTestId('review');
  await expect(r).toContainText('予算を 7,500円 超えました');
  await expect(r).toContainText('使いすぎたカテゴリ: 食費（8,500円 超過）');
  await expect(page.getByTestId('suggest')).toContainText('30,000円');
  await page.getByRole('button', { name: '提案をカテゴリの予算に入れる' }).click();
  const s = (await stored(page)).books[0].settings;
  expect(s.catBudget).toEqual({ food: 30000, fun: 2000 });
  expect((await stored(page)).habit.reviewed).toBe('2026-11');
});

test('先取り貯金の計算 → 月の予算にする・予算の目安', async ({ page }) => {
  await page.goto('sakidori-chokin/');
  await expect(page.locator('#saving')).toBeInViewport();
  await page.getByTestId('sk-take').fill('250000');
  await page.getByTestId('sk-take').blur();
  await expect(page.getByTestId('sk-result')).toContainText('37,500円');
  await expect(page.getByTestId('sk-result')).toContainText('450,000円');
  await page.getByRole('button', { name: 'この内容で月の予算を決める' }).click();
  expect((await stored(page)).books[0].settings).toMatchObject({ saving: 37500, budget: 212000 });
  await page.goto('hitorigurashi/');
  await expect(page.getByTestId('guide')).toContainText('50,000円');
  await page.getByRole('button', { name: 'この目安を予算に入れる' }).click();
  expect((await stored(page)).books[0].settings.catBudget.rent).toBe(50000);
});
