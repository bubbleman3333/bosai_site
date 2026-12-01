import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { NOW, make, row, stored, tab, tick, watchExternal } from './helpers.ts';

test.beforeEach(async ({ page }) => {
  await page.clock.install({ time: NOW });
});

test('テンプレート → 条件 → チェック → 追加・数量・削除 → 保存（再読み込みで残る）', async ({ page }) => {
  const ext: string[] = [];
  watchExternal(page, ext);
  await page.goto('./');
  await page.getByTestId('tpl-grid').locator('[data-tpl="ryokou"]').click();
  // 2 泊・大人 2 人・冬
  await page.getByRole('button', { name: '大人を増やす' }).click();
  await page.getByRole('radio', { name: '冬' }).check();
  await page.locator('[data-opt="car"]').check();
  await expect(page.getByTestId('preview-count')).toContainText('項目');
  await page.getByTestId('create').click();
  await expect(page.getByRole('tab', { name: /チェック/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('.cond-line')).toContainText('2泊3日・大人2人・冬・車で行く');
  await expect(row(page, '下着').locator('.qty-tag')).toHaveText('6枚');
  await expect(row(page, '防寒着（コート）')).toBeVisible();
  await expect(row(page, '運転免許証')).toBeVisible();
  const total = await page.locator('li.item').count();
  await tick(page, '財布（現金・カード）');
  await tick(page, 'スマホ');
  await expect(page.getByTestId('progress')).toContainText(`2 / ${total}`);
  await expect(page.locator('#g-kicho .group-count')).toContainText('2/');

  // 未チェックだけ
  await page.getByTestId('hide-done').check();
  await expect(row(page, 'スマホ')).toHaveCount(0);
  await page.getByTestId('hide-done').uncheck();
  await expect(row(page, 'スマホ')).toBeVisible();

  // 追加（数量つき）
  await page.locator('#add-name').fill('日傘 ×2本');
  await page.locator('#add-cat').selectOption({ label: 'その他' });
  await page.getByTestId('add').click();
  await expect(row(page, '日傘').locator('.qty-tag')).toHaveText('2本');

  // 編集で数量を変える
  await row(page, '日傘').getByRole('button', { name: '日傘を編集' }).click();
  await page.getByRole('button', { name: '数量を増やす' }).click();
  await page.getByRole('dialog').getByRole('button', { name: '保存' }).click();
  await expect(row(page, '日傘').locator('.qty-tag')).toHaveText('3本');

  // 削除 → 元に戻す
  await row(page, '家の鍵').getByRole('button', { name: '家の鍵を編集' }).click();
  await page.getByTestId('delete-item').click();
  await expect(row(page, '家の鍵')).toHaveCount(0);
  await page.getByRole('button', { name: '元に戻す' }).click();
  await expect(row(page, '家の鍵')).toBeVisible();

  // 並べ替え（未チェックを上に）
  await page.getByTestId('sort').selectOption('undone');
  await expect(page.locator('#g-kicho + .items li.item').last()).toHaveAttribute('data-item', /財布|スマホ/);

  await page.reload();
  await expect(page.getByRole('tab', { name: /チェック/ })).toHaveAttribute('aria-selected', 'true');
  await expect(row(page, '日傘').locator('.qty-tag')).toHaveText('3本');
  await expect(row(page, 'スマホ').locator('input')).toBeChecked();
  const s = await stored(page);
  expect(s.lists.length).toBe(1);
  expect(s.settings.sort).toBe('undone');
  expect(ext).toEqual([]);
});

test('毎回忘れる物・自分のテンプレート・複製で使い回す', async ({ page }) => {
  await page.goto('shucchou/');
  await page.getByTestId('create').click();
  await row(page, '名刺（多めに）').getByRole('button', { name: /毎回忘れる物にする/ }).click();
  await expect(row(page, '名刺（多めに）').getByRole('button', { name: /毎回忘れる物/ })).toHaveAttribute('aria-pressed', 'true');
  await page.locator('#add-name').fill('のど飴');
  await page.getByTestId('add').click();
  await row(page, 'のど飴').getByRole('button', { name: /毎回忘れる物にする/ }).click();
  await tick(page, 'のど飴');

  // 自分のテンプレートに保存
  await page.getByTestId('save-tpl').click();
  await page.locator('#name-input').fill('いつもの大阪出張');
  await page.getByRole('dialog').getByRole('button', { name: '保存' }).click();
  await expect(page.locator('.toast')).toContainText('いつもの大阪出張');

  // 複製はチェックが外れる
  await page.getByTestId('dup').click();
  await expect(page.locator('.list-title')).toContainText('（コピー）');
  await expect(row(page, 'のど飴').locator('input')).not.toBeChecked();

  // 同じテンプレートで新しく作ると、毎回忘れる物が ★ つきで入る
  await tab(page, 'つくる');
  await make(page, 'shucchou');
  await expect(row(page, 'のど飴').getByRole('button', { name: /毎回忘れる物/ })).toHaveAttribute('aria-pressed', 'true');
  await expect(row(page, '名刺（多めに）').getByRole('button', { name: /毎回忘れる物/ })).toHaveAttribute('aria-pressed', 'true');

  // 自分のテンプレートから作る
  await tab(page, 'つくる');
  await page.getByTestId('tpl-grid').getByRole('button', { name: /いつもの大阪出張/ }).click();
  await page.getByTestId('create-mine').click();
  await expect(page.locator('.list-title')).toContainText('いつもの大阪出張');
  await expect(row(page, 'のど飴')).toBeVisible();

  // マイリストに 4 件、テンプレート・毎回忘れる物が並ぶ
  await tab(page, 'マイリスト');
  await expect(page.getByTestId('lists').locator('li')).toHaveCount(4);
  await expect(page.getByTestId('my-templates')).toContainText('いつもの大阪出張');
  await expect(page.getByTestId('forgot')).toContainText('のど飴');
});

test('条件を変える: 泊数を増やすと枚数が増え、チェックは残る', async ({ page }) => {
  await page.goto('ryokou/');
  await page.getByTestId('create').click();
  await tick(page, 'スマホ');
  await expect(row(page, '下着').locator('.qty-tag')).toHaveText('3枚');
  await page.getByTestId('change-cond').click();
  await page.getByRole('button', { name: '泊数を増やす' }).click();
  await page.getByTestId('rebuild').click();
  await expect(row(page, '下着').locator('.qty-tag')).toHaveText('4枚');
  await expect(row(page, 'スマホ').locator('input')).toBeChecked();
  expect((await stored(page)).lists.length).toBe(1);
});

test('共有 URL: 開いた人の端末に同じリスト（チェックも）が入る。サーバーへは送らない', async ({ page, browser }) => {
  await page.goto('kodomo-ryokou/');
  await page.getByTestId('create').click();
  await tick(page, 'スマホ');
  await page.locator('#add-name').fill('ベビーカー');
  await page.getByTestId('add').click();
  const names = await page.locator('li.item').evaluateAll((els) => els.map((e) => e.getAttribute('data-item')));
  await page.getByTestId('share').click();
  await expect(page.getByTestId('share-url')).toHaveValue(/#l=z/);
  const url = await page.getByTestId('share-url').inputValue();
  expect(url).toMatch(/^http:\/\/localhost:\d+\/bosai_site\/mochimono\/#l=z[A-Za-z0-9_-]+$/);
  const text = await page.getByTestId('share-text').inputValue();
  expect(text).toContain('【旅行の持ち物】');
  expect(text).toContain('☑ スマホ');
  expect(text).toContain(url);
  expect(await page.getByTestId('line').getAttribute('href')).toMatch(/^https:\/\/line\.me\/R\/share\?text=/);
  await page.keyboard.press('Escape');

  // 別の人（別の端末）
  const ctx = await browser.newContext();
  const other = await ctx.newPage();
  const ext: string[] = [];
  const paths: string[] = [];
  watchExternal(other, ext);
  other.on('request', (r) => paths.push(r.url()));
  await other.goto(url);
  await expect(other.getByTestId('incoming')).toContainText(`「旅行の持ち物」（${names.length} 項目・1 項目チェック済み）`);
  await other.getByTestId('import').click();
  await expect(other.locator('li.item')).toHaveCount(names.length);
  expect(await other.locator('li.item').evaluateAll((els) => els.map((e) => e.getAttribute('data-item')))).toEqual(names);
  await expect(other.locator('li.item[data-item="スマホ"] input')).toBeChecked();
  await expect(other.locator('li.item[data-item="ベビーカー"]')).toBeVisible();
  expect(new URL(other.url()).hash).toBe('');
  // # 以降はリクエストに含まれない
  expect(paths.every((p) => !p.includes('#l='))).toBe(true);
  expect(ext).toEqual([]);
  // チェックなしで送る
  await page.getByTestId('share').click();
  await page.getByTestId('with-checks').uncheck();
  await expect(page.getByTestId('share-url')).not.toHaveValue(url);
  await ctx.close();
});

test('壊れた共有 URL はお知らせだけ出す', async ({ page }) => {
  await page.goto('./#l=zAAAA');
  await expect(page.locator('.toast')).toContainText('共有 URL を読めませんでした');
  await expect(page.getByTestId('incoming')).toHaveCount(0);
});

test('やること: 基準日から期限を出し、カレンダー（.ics）に追加できる', async ({ page }) => {
  await page.goto('hikkoshi/');
  await page.locator('#c-date').fill('2027-01-20');
  await page.locator('[data-opt="car"]').check();
  await page.getByTestId('create').click();
  // 1/20 の 7 日前 = 1/13
  await expect(row(page, '郵便局の転居届（e転居）').locator('.due')).toHaveText('1/13（水）まで・あと33日');
  await expect(row(page, '転入届（ほかの市区町村から）・転居届（同じ市区町村の中）').locator('.due')).toContainText('2/3（水）まで');
  await page.getByTestId('sort').selectOption('due');
  await expect(page.locator('li.item').first()).toHaveAttribute('data-item', /解約|業者|インターネット|学校/);
  await tick(page, '郵便局の転居届（e転居）');
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('ics').click()]);
  expect(dl.suggestedFilename()).toBe('mochimono-hikkoshi-20270120.ics');
  const ics = readFileSync((await dl.path())!, 'utf8').replace(/\r\n /g, '');
  const total = await page.locator('li.item').count();
  expect(ics.match(/BEGIN:VEVENT/g)!.length).toBe(total - 1);
  expect(ics).toContain('DTSTART;VALUE=DATE:20270113');
  expect(ics).not.toContain('郵便局の転居届');
  expect(ics).toContain('SUMMARY:運転免許証の住所変更（引っ越しのやることリスト）');
  await expect(page.locator('.toast')).toContainText(`${total - 1} 件の予定`);
  // 基準日を変えると期限も変わる
  await page.locator('#list-date').fill('2027-02-20');
  await expect(row(page, 'ダンボール・梱包材の用意').locator('.due')).toContainText('1/30（土）まで');
});

test('過ぎた期限は「過ぎています」', async ({ page }) => {
  await page.goto('oosouji/');
  await page.locator('#c-date').fill('2026-12-15');
  await page.getByTestId('create').click();
  await expect(row(page, '洗剤・道具をそろえる（重曹・クエン酸・ゴム手袋など）').locator('.due')).toContainText('過ぎています');
});

test('印刷: チェックボックスつきの表だけが印刷される', async ({ page }) => {
  await page.goto('bousai/');
  await page.getByTestId('create').click();
  await tick(page, 'カセットコンロ');
  await page.evaluate(() => (window.print = () => document.body.setAttribute('data-printed', '1')));
  await page.getByTestId('print').click();
  await expect(page.locator('body')).toHaveAttribute('data-printed', '1');
  await page.emulateMedia({ media: 'print' });
  const sheet = page.locator('.print-sheet');
  await expect(sheet).toBeVisible();
  await expect(sheet.locator('h2')).toHaveText('防災の備蓄リスト');
  await expect(sheet).toContainText('飲料水（飲む・調理用） ×42L');
  await expect(sheet).toContainText('☑ カセットコンロ');
  await expect(sheet).toContainText('出典: 首相官邸');
  const n = await page.locator('li.item').count();
  expect(await sheet.locator('li').count()).toBe(n);
  for (const sel of ['.tabs', '.toolbar', '.site-header', '.seo', '.site-footer', '.bottom-bar', '.add-form']) await expect(page.locator(sel).first()).toBeHidden();
  await page.emulateMedia({ media: 'screen' });
  await expect(sheet).toBeHidden();
});

test('キーボード操作: N で追加欄、H で未チェックだけ、↑↓ で項目を移動、Space でチェック', async ({ page }) => {
  await page.goto('onsen/');
  await page.getByTestId('create').click();
  await page.locator('body').click({ position: { x: 2, y: 2 } });
  await page.keyboard.press('n');
  await expect(page.locator('#add-name')).toBeFocused();
  await page.keyboard.type('耳栓');
  await page.keyboard.press('Enter');
  await expect(row(page, '耳栓')).toBeVisible();
  await page.locator('.item-check').first().focus();
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Space');
  await expect(page.locator('.item-check').nth(1)).toBeChecked();
  await page.keyboard.press('h');
  await expect(page.getByTestId('hide-done')).toBeChecked();
  // タブも矢印キーで
  await page.getByRole('tab', { name: /チェック/ }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: /マイリスト/ })).toBeFocused();
  await expect(page.getByRole('tab', { name: /マイリスト/ })).toHaveAttribute('aria-selected', 'true');
});

test('ランディングから開くと、そのテンプレート・条件で始まる', async ({ page }) => {
  await page.goto('kodomo-ryokou/');
  await expect(page.getByTestId('tpl-grid').locator('[data-tpl="ryokou"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#c-k')).toHaveValue('1');
  await expect(page.locator('#c-a')).toHaveValue('2');
  await page.goto('kisei/');
  await expect(page.locator('[data-opt="kisei"]')).toBeChecked();
  await page.goto('bousai/');
  await expect(page.locator('#c-n')).toHaveValue('7');
  await page.goto('./?t=camp&n=3');
  await expect(page.locator('#c-n')).toHaveValue('3');
});

test('マイリスト: 削除と元に戻す、テーマ、すべて消す', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('create').click();
  await tab(page, 'マイリスト');
  await page.getByRole('button', { name: '旅行の持ち物を削除' }).click();
  await expect(page.getByTestId('lists')).toHaveCount(0);
  await page.getByRole('button', { name: '元に戻す' }).click();
  await expect(page.getByTestId('lists').locator('li')).toHaveCount(1);
  await page.getByRole('radio', { name: 'ダーク' }).check();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await tab(page, 'マイリスト');
  await page.getByRole('button', { name: 'この端末のデータをすべて消す' }).click();
  await page.getByTestId('confirm-clear').click();
  expect((await stored(page)).lists).toEqual([]);
});
