import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { FX, grab, recordDownloads, jpegSize, openTab, order, pick, pngSize, savePdf, unzip, upload } from './helpers.ts';
import { pdfInfo, pdfTexts } from './pdf.ts';

const texts = async (b: Uint8Array) => (await pdfTexts(b)).map((p) => p.text.replace(' Tojiru test fixture', '').trim());
const A4 = { w: 595, h: 842 };

test.beforeEach(async ({ page }) => {
  await recordDownloads(page);
  await page.goto('./');
  await expect(page.getByTestId('dropzone')).toBeVisible();
});

test('結合: 2 つの PDF を順につなげる（ページ数・向き・順番・タイトルの引き継ぎ）', async ({ page }) => {
  await upload(page, ['a4-3p.pdf', 'land-2p.pdf'], 5);
  await expect(page.getByTestId('summary')).toContainText('2 ファイル・5 ページ');
  await expect(page.getByTestId('file-row')).toHaveCount(2);
  const out = await savePdf(page);
  expect(out.name).toBe('a4-3p_ほか1件.pdf');
  const info = await pdfInfo(out.bytes);
  expect(info.pages.map((p) => [p.w, p.h])).toEqual([[A4.w, A4.h], [A4.w, A4.h], [A4.w, A4.h], [A4.h, A4.w], [A4.h, A4.w]]);
  expect(await texts(out.bytes)).toEqual(['Page 1', 'Page 2', 'Page 3', 'Land A', 'Land B']);
  expect(info.title).toBe('Sample A4');
  expect(info.author).toBe('Tojiru Test');
  expect(info.producer).toBe('Tojiru');
  await expect(page.getByTestId('toast')).toContainText('保存しました');
});

test('結合: ファイルの順番を入れ替え・ページ範囲「3,1」を指定・ファイル名を変える', async ({ page }) => {
  await upload(page, ['a4-3p.pdf', 'land-2p.pdf'], 5);
  await page.getByRole('button', { name: '「land-2p.pdf」を前へ' }).click();
  await expect(page.getByTestId('file-row').first()).toContainText('land-2p.pdf');
  const row = page.getByTestId('file-row').filter({ hasText: 'a4-3p.pdf' });
  await row.getByTestId('range-input').fill('3,1');
  await row.getByTestId('range-apply').click();
  await expect(page.getByTestId('page')).toHaveCount(4);
  await expect(row).toContainText('2 / 3 ページ');
  // 範囲の間違いはエラー
  await row.getByTestId('range-input').fill('1-9');
  await row.getByTestId('range-apply').click();
  await expect(row.getByRole('alert')).toContainText('ページは 3 まで');
  await page.getByTestId('outname').fill('提出用まとめ');
  const out = await savePdf(page);
  expect(out.name).toBe('提出用まとめ.pdf');
  expect(await texts(out.bytes)).toEqual(['Land A', 'Land B', 'Page 3', 'Page 1']);
});

test('並べ替え: ページをドラッグで移動・ファイルの行をドラッグで移動', async ({ page }) => {
  await upload(page, ['a4-3p.pdf'], 3);
  const cards = page.getByTestId('page');
  // 3 ページ目をつかんで 1 ページ目の左へ（スマホ幅では 2 段になるので、両方が見える位置までスクロール）
  await cards.nth(0).evaluate((e) => e.scrollIntoView({ block: 'start' }));
  const from = (await cards.nth(2).locator('.thumb').boundingBox())!;
  const to = (await cards.nth(0).locator('.thumb').boundingBox())!;
  await page.mouse.move(from.x + from.width / 2, from.y + from.height / 2);
  await page.mouse.down();
  await page.mouse.move(from.x + from.width / 2 - 20, from.y + from.height / 2, { steps: 4 });
  await page.mouse.move(to.x + 8, to.y + to.height / 2, { steps: 8 });
  await expect(cards.nth(0)).toHaveClass(/drop-before/);
  await page.mouse.up();
  expect(await order(page)).toEqual([3, 1, 2]);
  // ドラッグのあとの click で選択は切り替わらない
  await expect(page.locator('.card.selected')).toHaveCount(0);

  // ファイルの行のドラッグ
  await upload(page, ['land-2p.pdf'], 5);
  const rows = page.getByTestId('file-row');
  await rows.nth(0).evaluate((e) => e.scrollIntoView({ block: 'center' }));
  const r2 = (await rows.nth(1).boundingBox())!;
  const r1 = (await rows.nth(0).boundingBox())!;
  await page.mouse.move(r2.x + 60, r2.y + 20);
  await page.mouse.down();
  await page.mouse.move(r2.x + 60, r2.y + 10, { steps: 3 });
  await page.mouse.move(r1.x + 60, r1.y + 6, { steps: 8 });
  await page.mouse.up();
  await expect(rows.first()).toContainText('land-2p.pdf');
  const out = await savePdf(page);
  expect(await texts(out.bytes)).toEqual(['Land A', 'Land B', 'Page 3', 'Page 1', 'Page 2']);
});

test('ページ削除・元に戻す・やり直す', async ({ page }) => {
  await upload(page, ['a4-3p.pdf'], 3);
  await pick(page, 1);
  await expect(page.getByTestId('summary')).toContainText('1 ページを選択中');
  await page.getByTestId('delete').click();
  await expect(page.getByTestId('page')).toHaveCount(2);
  await page.getByTestId('undo').click();
  await expect(page.getByTestId('page')).toHaveCount(3);
  await page.getByTestId('redo').click();
  await expect(page.getByTestId('page')).toHaveCount(2);
  const out = await savePdf(page);
  expect(await texts(out.bytes)).toEqual(['Page 1', 'Page 3']);
  expect((await pdfInfo(out.bytes)).pages).toHaveLength(2);
});

test('回転: 1 ページだけ・全ページ・元から /Rotate のあるページ', async ({ page }) => {
  await upload(page, ['a4-3p.pdf', 'rotated.pdf'], 4);
  await page.getByRole('button', { name: '1 ページ目を右に回転' }).click();
  await expect(page.getByTestId('page').first()).toHaveAttribute('data-rot', '90');
  // 何も選ばずに「左に回転」→ 全ページ
  await page.getByRole('button', { name: '左に回転', exact: true }).click();
  await expect(page.getByTestId('toast')).toContainText('すべてのページ');
  await expect(page.getByTestId('page').first()).toHaveAttribute('data-rot', '0');
  // 4 ページ目（元が 90 度）を右に 2 回
  await pick(page, 3);
  await page.getByRole('button', { name: '右に回転', exact: true }).click();
  await page.getByRole('button', { name: '右に回転', exact: true }).click();
  const out = await savePdf(page);
  const info = await pdfInfo(out.bytes);
  // 元 0 → 0、元 0 → 270、元 90 → 90-90+180 = 180
  expect(info.pages.map((p) => p.rot)).toEqual([0, 270, 270, 180]);
});

test('複製・空白ページ・抽出', async ({ page }) => {
  await upload(page, ['a4-3p.pdf'], 3);
  await pick(page, 0);
  await page.keyboard.press('d');
  await expect(page.getByTestId('page')).toHaveCount(4);
  expect(await order(page)).toEqual([1, 1, 2, 3]);
  await page.getByRole('button', { name: '空白ページ' }).click();
  await expect(page.getByTestId('page')).toHaveCount(5);
  await expect(page.getByTestId('page').nth(1)).toHaveAttribute('data-index', '-1');
  const out = await savePdf(page);
  const info = await pdfInfo(out.bytes);
  expect(info.pages).toHaveLength(5);
  expect(info.pages[1]).toMatchObject({ w: A4.w, h: A4.h });
  expect(await texts(out.bytes)).toEqual(['Page 1', '', 'Page 1', 'Page 2', 'Page 3']);

  // 抽出: 3 ページ目と 5 ページ目
  await page.keyboard.press('Escape');
  await pick(page, 3);
  await pick(page, 4);
  const ex = await grab(page, () => page.getByTestId('extract').click());
  expect(ex.name).toBe('a4-3p_抽出.pdf');
  expect(await texts(ex.bytes)).toEqual(['Page 2', 'Page 3']);
});

test('分割: ◯ページごと・1 ページずつ・範囲・しおり・一覧で区切る（ZIP の中身）', async ({ page }) => {
  await upload(page, ['chapters-6p.pdf'], 6);
  await openTab(page, '分割');
  await page.getByTestId('split-every').fill('4');
  await expect(page.getByTestId('plan-count')).toHaveText('2');
  await page.getByTestId('split-every').fill('2');
  await expect(page.getByTestId('plan-part')).toHaveCount(3);
  let z = await grab(page, () => page.getByTestId('split-save').click());
  expect(z.name).toBe('chapters-6p_分割.zip');
  let files = unzip(z.bytes);
  expect(files.map((f) => f.name)).toEqual(['chapters-6p_01.pdf', 'chapters-6p_02.pdf', 'chapters-6p_03.pdf']);
  for (const f of files) expect((await pdfInfo(f.data)).pages).toHaveLength(2);
  expect(await texts(files[1].data)).toEqual(['Chapter page 3', 'Chapter page 4']);

  await page.getByRole('radio', { name: '1 ページずつ' }).check();
  await expect(page.getByTestId('plan-part')).toHaveCount(6);

  await page.getByRole('radio', { name: '範囲を指定' }).check();
  await page.getByTestId('split-ranges').fill('1-2, 9');
  await expect(page.getByTestId('plan-error')).toContainText('6 まで');
  await page.getByTestId('split-ranges').fill('1-2,3-6');
  z = await grab(page, () => page.getByTestId('split-save').click());
  files = unzip(z.bytes);
  expect(files.map((f) => f.name)).toEqual(['chapters-6p_01_p1-2.pdf', 'chapters-6p_02_p3-6.pdf']);
  expect((await pdfInfo(files[1].data)).pages).toHaveLength(4);

  await page.getByRole('radio', { name: 'しおり（目次）ごと' }).check();
  await expect(page.getByTestId('plan-part')).toHaveCount(3);
  await expect(page.getByTestId('plan-part').first()).toContainText('第1章 はじめに');
  z = await grab(page, () => page.getByTestId('split-save').click());
  files = unzip(z.bytes);
  expect(files.map((f) => f.name)).toEqual(['chapters-6p_01_第1章 はじめに.pdf', 'chapters-6p_02_第2章 方法.pdf', 'chapters-6p_03_第3章 結果.pdf']);
  expect(await texts(files[2].data)).toEqual(['Chapter page 5', 'Chapter page 6']);

  await page.getByRole('radio', { name: '一覧で区切る' }).check();
  await expect(page.getByTestId('plan-error')).toBeVisible();
  await page.getByTestId('cut').nth(0).click();
  await page.getByTestId('cut').nth(3).click();
  await expect(page.getByTestId('plan-part')).toHaveCount(3);
  z = await grab(page, () => page.getByTestId('split-save').click());
  files = unzip(z.bytes);
  expect(await Promise.all(files.map(async (f) => (await pdfInfo(f.data)).pages.length))).toEqual([1, 3, 2]);
});

test('画像→PDF: 用紙・自動の向き・EXIF の向き・1 枚に 2 つ・画像と同じ大きさ', async ({ page }) => {
  await page.goto('./gazou-pdf/');
  await expect(page.getByRole('tab', { name: '画像→PDF' })).toHaveAttribute('aria-selected', 'true');
  await upload(page, ['photo.jpg', 'tall.png', 'exif6.jpg'], 3);
  let out = await savePdf(page);
  let info = await pdfInfo(out.bytes);
  // 横長の写真は A4 横、縦長は A4 縦。EXIF の向き 6 の写真（保存は 800×600）は縦長として扱う
  expect(info.pages.map((p) => [p.w, p.h])).toEqual([[A4.h, A4.w], [A4.w, A4.h], [A4.w, A4.h]]);
  expect(info.images).toEqual([1, 1, 1]);

  await page.getByRole('radio', { name: '2', exact: true }).check();
  out = await savePdf(page);
  info = await pdfInfo(out.bytes);
  expect(info.pages.length).toBe(2);
  expect(info.images).toEqual([2, 1]);

  await page.getByTestId('paper').selectOption('image');
  await page.getByRole('radio', { name: 'なし' }).check();
  out = await savePdf(page);
  info = await pdfInfo(out.bytes);
  // 1px = 0.75pt（96dpi）
  expect(info.pages.map((p) => [p.w, p.h])).toEqual([[900, 600], [450, 675], [450, 600]]);

  await page.getByTestId('paper').selectOption('B5');
  await page.getByRole('radio', { name: '横' }).check();
  await page.getByRole('radio', { name: '1', exact: true }).check();
  out = await savePdf(page);
  info = await pdfInfo(out.bytes);
  expect(info.pages.every((p) => p.w === 729 && p.h === 516)).toBe(true);
});

test('PDF→画像: PNG を ZIP で・選んだページだけ JPEG・回転したページ', async ({ page }) => {
  await upload(page, ['a4-3p.pdf', 'land-2p.pdf'], 5);
  await openTab(page, 'PDF→画像');
  await page.getByRole('radio', { name: '72dpi' }).check();
  let z = await grab(page, () => page.getByTestId('img-save').click());
  expect(z.name).toBe('a4-3p_ほか1件_画像.zip');
  const files = unzip(z.bytes);
  expect(files.map((f) => f.name)).toEqual(['a4-3p_ほか1件_01.png', 'a4-3p_ほか1件_02.png', 'a4-3p_ほか1件_03.png', 'a4-3p_ほか1件_04.png', 'a4-3p_ほか1件_05.png']);
  expect(pngSize(files[0].data)).toEqual([595, 841]);
  expect(pngSize(files[3].data)).toEqual([841, 595]);

  // 1 ページ目を回転して、選んだページだけ JPEG 150dpi
  await page.getByRole('button', { name: '1 ページ目を右に回転' }).click();
  await pick(page, 0);
  await page.getByRole('radio', { name: /JPEG/ }).check();
  await page.getByRole('radio', { name: '150dpi' }).check();
  await page.getByRole('radio', { name: /選んだページ/ }).check();
  z = await grab(page, () => page.getByTestId('img-save').click());
  expect(z.name).toBe('a4-3p_ほか1件_01.jpg');
  expect(jpegSize(z.bytes)).toEqual([1753, 1240]);
});

test('ページ番号: 書式・位置・表紙を除く・回転したページでも見た目の下中央', async ({ page }) => {
  await upload(page, ['a4-3p.pdf', 'rotated.pdf'], 4);
  await openTab(page, '番号・透かし');
  await page.getByTestId('numbers-on').check();
  await page.getByTestId('num-format').selectOption('n/total');
  // サムネイルに位置の目安
  await expect(page.locator('.ov-num').first()).toHaveText('1 / 4');
  await expect(page.getByTestId('finishing')).toContainText('ページ番号');
  let out = await savePdf(page);
  let pages = await pdfTexts(out.bytes);
  for (let i = 0; i < 4; i++) {
    const num = pages[i].items.find((t) => t.s === `${i + 1} / 4`);
    expect(num, `page ${i + 1}`).toBeTruthy();
    // 見た目の下中央（左上原点の割合で y は下のほう、x は中央付近）
    expect(num!.y).toBeGreaterThan(0.9);
    expect(Math.abs(num!.x - 0.5)).toBeLessThan(0.06);
  }

  await page.getByRole('switch', { name: '1 ページ目（表紙）には入れない' }).check();
  await page.getByRole('radio', { name: '右上' }).check();
  await page.getByTestId('num-format').selectOption('-n-');
  out = await savePdf(page);
  pages = await pdfTexts(out.bytes);
  expect(pages[0].items.some((t) => /^- \d -$/.test(t.s))).toBe(false);
  const n = pages[1].items.find((t) => t.s === '- 1 -')!;
  expect(n.y).toBeLessThan(0.1);
  expect(n.x).toBeGreaterThan(0.8);
  expect(pages[3].items.some((t) => t.s === '- 3 -')).toBe(true);
});

test('透かし（日本語）を入れる・メタデータの編集と削除', async ({ page }) => {
  await upload(page, ['a4-3p.pdf'], 3);
  await openTab(page, '番号・透かし');
  await page.getByTestId('wm-on').check();
  await page.getByRole('button', { name: 'コピー禁止' }).click();
  await expect(page.getByTestId('wm-text')).toHaveValue('コピー禁止');
  await expect(page.locator('.ov-wm').first()).toHaveAttribute('data-text', 'コピー禁止');
  await openTab(page, '情報・軽量化');
  await expect(page.getByTestId('meta-title')).toHaveValue('Sample A4');
  await page.getByTestId('meta-title').fill('見積書 2026');
  await page.getByTestId('meta-author').fill('山田 太郎');
  let out = await savePdf(page);
  let info = await pdfInfo(out.bytes);
  expect(info.images).toEqual([1, 1, 1]);
  expect(info.title).toBe('見積書 2026');
  expect(info.author).toBe('山田 太郎');

  await page.getByTestId('meta-strip').check();
  out = await savePdf(page);
  info = await pdfInfo(out.bytes);
  expect(info.title).toBeUndefined();
  expect(info.producer).toBeUndefined();
  expect(info.hasInfo).toBe(false);
});

test('軽量化: スキャン PDF は小さくなる・文字だけの PDF は「効果なし」で保存しない', async ({ page }) => {
  const before = readFileSync(FX('scan.pdf')).length;
  await page.goto('./keiryouka/');
  await expect(page.getByRole('radio', { name: '中（おすすめ）' })).toBeChecked();
  await upload(page, ['scan.pdf'], 1);
  const out = await grab(page, () => page.getByTestId('compress-save').click());
  expect(out.bytes.length).toBeLessThan(before * 0.7);
  await expect(page.getByTestId('result')).toContainText('−');
  await expect(page.getByTestId('result')).toContainText('1 個を圧縮し直しました');
  expect((await pdfInfo(out.bytes)).images).toEqual([1]);

  await page.goto('./keiryouka/');
  await upload(page, ['a4-3p.pdf'], 3);
  let downloaded = false;
  page.on('download', () => (downloaded = true));
  await page.getByTestId('compress-save').click();
  await expect(page.getByTestId('no-effect')).toBeVisible();
  await expect(page.getByTestId('toast')).toContainText('効果がありませんでした');
  expect(downloaded).toBe(false);
  const anyway = await grab(page, () => page.getByRole('button', { name: 'それでも保存する' }).click());
  expect((await pdfInfo(anyway.bytes)).pages).toHaveLength(3);
});

test('パスワード付き PDF: パスワードを入れて開く（表示と画像化のみ・保存はしない）', async ({ page }) => {
  await page.locator('#file-input').setInputFiles([FX('secret.pdf')]);
  const dlg = page.getByRole('dialog', { name: 'パスワードを入れて開く' });
  await expect(dlg).toBeVisible();
  await dlg.getByTestId('pw-input').fill('wrong');
  await dlg.getByRole('button', { name: '開く' }).click();
  await expect(dlg.getByRole('alert')).toHaveText('パスワードが違います');
  await dlg.getByTestId('pw-input').fill('tojiru');
  await dlg.getByRole('button', { name: '開く' }).click();
  await expect(dlg).toBeHidden();
  await expect(page.getByTestId('page')).toHaveCount(2);
  await expect(page.locator('.badge.lock')).toHaveCount(2);
  let downloaded = false;
  page.on('download', () => (downloaded = true));
  await page.getByTestId('save-pdf').click();
  await expect(page.getByTestId('toast')).toContainText('保存に含められません');
  expect(downloaded).toBe(false);
  await openTab(page, 'PDF→画像');
  await page.getByRole('radio', { name: '72dpi' }).check();
  const z = await grab(page, () => page.getByTestId('img-save').click());
  expect(unzip(z.bytes).map((f) => pngSize(f.data))).toEqual([
    [595, 841],
    [595, 841],
  ]);
});

test('パスワード付き PDF を外す・PDF でないファイルと壊れた PDF', async ({ page }) => {
  await page.locator('#file-input').setInputFiles([FX('secret.pdf')]);
  await page.getByRole('button', { name: 'このファイルを外す' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.locator('#file-input').setInputFiles([FX('not-pdf.txt')]);
  await expect(page.getByTestId('toast')).toContainText('読み込めませんでした: not-pdf.txt');
  await page.locator('#file-input').setInputFiles([FX('broken.pdf')]);
  await expect(page.getByTestId('toast')).toContainText('broken.pdf');
  await expect(page.getByTestId('page')).toHaveCount(0);
  await expect(page.getByTestId('dropzone')).toBeVisible();
});

test('ドラッグ＆ドロップでファイルを読み込む', async ({ page }) => {
  const b64 = readFileSync(FX('land-2p.pdf')).toString('base64');
  const dt = await page.evaluateHandle((b) => {
    const d = new DataTransfer();
    const bytes = Uint8Array.from(atob(b), (c) => c.charCodeAt(0));
    d.items.add(new File([bytes], 'dropped.pdf', { type: 'application/pdf' }));
    return d;
  }, b64);
  await page.dispatchEvent('main', 'dragenter', { dataTransfer: dt });
  await expect(page.getByTestId('dropzone')).toHaveClass(/over/);
  await page.dispatchEvent('main', 'drop', { dataTransfer: dt });
  await expect(page.getByTestId('page')).toHaveCount(2);
  await expect(page.getByTestId('file-row')).toContainText('dropped.pdf');
});

test('キーボード操作: 矢印で移動・Space で選択・Alt+→ で移動・R で回転・Ctrl+Z・?', async ({ page }) => {
  await upload(page, ['a4-3p.pdf'], 3);
  await page.getByTestId('page').first().locator('input.sel').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByTestId('page').nth(1).locator('input.sel')).toBeFocused();
  await page.keyboard.press('Space');
  await expect(page.getByTestId('page').nth(1)).toHaveClass(/selected/);
  await page.keyboard.press('Alt+ArrowRight');
  expect(await order(page)).toEqual([1, 3, 2]);
  await page.keyboard.press('r');
  await expect(page.getByTestId('page').nth(2)).toHaveAttribute('data-rot', '90');
  await page.keyboard.press('Control+z');
  await expect(page.getByTestId('page').nth(2)).toHaveAttribute('data-rot', '0');
  await page.keyboard.press('Control+a');
  await expect(page.locator('.card.selected')).toHaveCount(3);
  await page.keyboard.press('Escape');
  await expect(page.locator('.card.selected')).toHaveCount(0);
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog', { name: 'キーボード操作' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  // タブは矢印キーで移動
  await page.getByRole('tab', { name: '結合・保存' }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: '分割' })).toBeFocused();
  await expect(page.getByRole('tab', { name: '分割' })).toHaveAttribute('aria-selected', 'true');
  // Ctrl+S で保存
  const out = await grab(page, () => page.keyboard.press('Control+s'));
  expect(await texts(out.bytes)).toEqual(['Page 1', 'Page 3', 'Page 2']);
});

test('設定の保存・初期化・テーマ', async ({ page }) => {
  await openTab(page, '番号・透かし');
  await page.getByTestId('numbers-on').check();
  await page.getByLabel('表示の色').selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.waitForTimeout(400);
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await openTab(page, '番号・透かし');
  await expect(page.getByTestId('numbers-on')).toBeChecked();
  await page.getByRole('button', { name: '設定を初期状態に戻す' }).click();
  await expect(page.getByTestId('numbers-on')).not.toBeChecked();
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /./);
});

test('メインスレッドでも処理できる（?engine=main）', async ({ page }) => {
  await page.goto('./?engine=main');
  await expect(page.getByText('処理: メインスレッド（端末内）')).toBeVisible();
  await upload(page, ['a4-3p.pdf', 'photo.jpg'], 4);
  await openTab(page, '番号・透かし');
  await page.getByTestId('numbers-on').check();
  const out = await savePdf(page);
  const info = await pdfInfo(out.bytes);
  expect(info.pages).toHaveLength(4);
  expect((await pdfTexts(out.bytes))[3].items.some((t) => t.s === '4')).toBe(true);
});
