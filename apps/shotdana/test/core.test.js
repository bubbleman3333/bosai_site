'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../src/core');

const D = (y, mo, d, h = 0, mi = 0, s = 0) => new Date(y, mo - 1, d, h, mi, s);

test('画像ファイルとスクショらしい名前の判定', () => {
  assert.equal(core.isImageFile('a.PNG'), true);
  assert.equal(core.isImageFile('a.jpeg'), true);
  assert.equal(core.isImageFile('a.txt'), false);
  assert.equal(core.isImageFile('.hidden.png'), false);
  assert.equal(core.isImageFile('noext'), false);
  assert.equal(core.looksLikeScreenshot('スクリーンショット 2026-12-01 14.05.33.png'), true);
  assert.equal(core.looksLikeScreenshot('Screenshot 2026-12-01 140533.png'), true);
  assert.equal(core.looksLikeScreenshot('Screen Shot 2020-01-01 at 1.00.00 PM.png'), true);
  assert.equal(core.looksLikeScreenshot('Screenshot from 2026-12-01 14-05-33.png'), true);
  assert.equal(core.looksLikeScreenshot('ｽｸﾘｰﾝｼｮｯﾄ 2026.png'), true);
  assert.equal(core.looksLikeScreenshot('旅行の写真.jpg'), false);
});

test('ファイル名から撮影日時を読む（Mac / Windows / Linux の形式）', () => {
  assert.deepEqual(core.parseDateFromName('スクリーンショット 2026-12-01 14.05.33.png'), D(2026, 12, 1, 14, 5, 33));
  assert.deepEqual(core.parseDateFromName('Screenshot 2026-12-01 at 2.05.33 PM.png'), D(2026, 12, 1, 14, 5, 33));
  assert.deepEqual(core.parseDateFromName('Screenshot 2026-12-01 at 12.10.00 AM.png'), D(2026, 12, 1, 0, 10, 0));
  assert.deepEqual(core.parseDateFromName('スクリーンショット 2026-12-01 140533.png'), D(2026, 12, 1, 14, 5, 33));
  assert.deepEqual(core.parseDateFromName('Screenshot from 2026-12-01 14-05-33.png'), D(2026, 12, 1, 14, 5, 33));
  assert.deepEqual(core.parseDateFromName('Screenshot_20261201_140533.png'), D(2026, 12, 1, 14, 5, 33));
  assert.deepEqual(core.parseDateFromName('capture 2026-03-04.png'), D(2026, 3, 4));
  assert.equal(core.parseDateFromName('Screenshot (12).png'), null);
  assert.equal(core.parseDateFromName('2026-13-01.png'), null);
  assert.equal(core.parseDateFromName('2026-02-30.png'), null);
});

test('ファイル名の安全化', () => {
  assert.equal(core.sanitizeFileName('請求書/見積:2026?'), '請求書 見積 2026');
  assert.equal(core.sanitizeFileName('  ..秘密..  '), '秘密');
  assert.equal(core.sanitizeFileName('CON'), '_CON');
  assert.equal(core.sanitizeFileName('a\u0000b\nc'), 'abc');
  assert.equal(core.sanitizeFileName('ＡＢＣ　１２３'), 'ABC 123');
  assert.equal(core.sanitizeFileName('あ'.repeat(100), { maxLength: 10 }), 'あ'.repeat(10));
  assert.equal(core.sanitizeFileName('😀'.repeat(5), { maxLength: 3 }), '😀😀😀');
});

test('OCR テキストから先頭の意味のある語を取り出す', () => {
  assert.equal(core.pickTitle('14:05\n請 求 書 の 件\nお世話になっております'), '請求書の件');
  assert.equal(core.pickTitle('https://example.com\n|||\n会議は14時からです。資料を確認'), '会議は14時からです');
  assert.equal(core.pickTitle('2026/12/01\n---\nError: Cannot find module'), 'Error Cannot find');
  assert.equal(core.pickTitle('12 34 %%\n@@ ##'), '');
  assert.equal(core.pickTitle(''), '');
  assert.equal(core.pickTitle('function total(items) {\n}'), 'function total');
  assert.equal(core.pickTitle('会議（第2回）の資料'), '会議(第2回)の資料');
  assert.equal(core.pickTitle('とても長い見出しがここに入ってしまう場合は途中で切ります', { maxLength: 10 }), 'とても長い見出しがこ');
  assert.equal(core.pickTitle('【重要】 お知らせ'), '重要 お知らせ');
});

test('名前の規則を展開する', () => {
  const ctx = { date: D(2026, 12, 1, 14, 5, 9), title: '請求書の件', originalName: 'Screenshot 1.png' };
  assert.equal(core.buildFileName(core.DEFAULT_NAME_RULE, ctx, '.PNG'), '2026-12-01_1405_請求書の件.png');
  assert.equal(core.buildFileName('{文字}_{年}{月}{日}{時}{分}{秒}', ctx, '.png'), '請求書の件_20261201140509.png');
  assert.equal(core.buildFileName('{元の名前}', ctx, '.png'), 'Screenshot 1.png');
  // 文字が取れないときは「スクショ」
  assert.equal(core.buildFileName(core.DEFAULT_NAME_RULE, { ...ctx, title: '' }, '.png'), '2026-12-01_1405_スクショ.png');
  // 規則が空・危険な文字だけでも既定に戻る
  assert.equal(core.buildFileName('///', ctx, '.png'), '2026-12-01_1405_請求書の件.png');
});

test('フォルダの規則を展開する（.. は捨てる）', () => {
  const ctx = { date: D(2026, 1, 5), title: 'x' };
  assert.deepEqual(core.buildFolderParts(core.DEFAULT_FOLDER_RULE, ctx), ['2026', '01']);
  assert.deepEqual(core.buildFolderParts('{年}年/{月}月/{日}', ctx), ['2026年', '01月', '05']);
  assert.deepEqual(core.buildFolderParts('../../etc', ctx), ['etc']);
  assert.deepEqual(core.buildFolderParts('', ctx), []);
});

test('同名があれば番号を付ける', () => {
  const taken = new Set(['a.png', 'a (2).png']);
  assert.equal(core.uniqueName('b.png', (n) => taken.has(n)), 'b.png');
  assert.equal(core.uniqueName('a.png', (n) => taken.has(n)), 'a (3).png');
});

test('検索: 全角半角・大小・空白を無視し、複数語は AND', () => {
  const items = [
    { id: 1, name: '2026-12-01_1405_請求書の件.png', ocrText: '請 求 書 の 件\nお世話になっております', organizedAt: 1 },
    { id: 2, name: '2026-12-02_0900_Error.png', ocrText: 'Error: Cannot find module', organizedAt: 2 },
    { id: 3, name: 'x.png', ocrText: 'ＡＢＣ商事 御中', organizedAt: 3 },
  ];
  assert.deepEqual(core.searchItems(items, '').map((i) => i.id), [3, 2, 1]);
  assert.deepEqual(core.searchItems(items, '請求書').map((i) => i.id), [1]);
  assert.deepEqual(core.searchItems(items, 'お世話 請求').map((i) => i.id), [1]);
  assert.deepEqual(core.searchItems(items, 'お世話 エラー').map((i) => i.id), []);
  assert.deepEqual(core.searchItems(items, 'cannot MODULE').map((i) => i.id), [2]);
  assert.deepEqual(core.searchItems(items, 'abc').map((i) => i.id), [3]);
  assert.deepEqual(core.searchItems(items, '12-02').map((i) => i.id), [2]);
});

test('無料枠は 1 日 20 枚、日付が変わると戻る、Pro は無制限', () => {
  const now = D(2026, 12, 1, 10);
  let usage = null;
  assert.equal(core.quotaState(usage, now, false).remaining, 20);
  for (let i = 0; i < 20; i++) usage = core.consumeQuota(usage, now);
  assert.equal(core.quotaState(usage, now, false).remaining, 0);
  assert.equal(core.quotaState(usage, D(2026, 12, 2, 0, 1), false).remaining, 20);
  assert.equal(core.quotaState(usage, now, true).remaining, Infinity);
  assert.equal(core.consumeQuota(usage, D(2026, 12, 2)).count, 1);
});

test('抜粋', () => {
  assert.equal(core.excerpt('請 求 書\nの件'), '請求書 の件');
  assert.equal(core.excerpt('a'.repeat(10), 5), 'aaaaa…');
});

test('自動タグ: OCR の内容から種類を判定する', () => {
  assert.deepEqual(core.detectTags('請 求 書 の 件\n合計 ¥12,000'), ['請求書', '金額']);
  assert.deepEqual(core.detectTags('Error: Cannot find module\nat Object.<anonymous>'), ['エラー']);
  assert.deepEqual(core.detectTags('const a = () => {\n  return 1;\n}'), ['コード']);
  assert.deepEqual(core.detectTags('function total(items) {\n  return items.reduce((a, b) => a + b, 0);\n}'), ['コード']);
  assert.deepEqual(core.detectTags('Total: $120'), ['金額']);
  assert.deepEqual(core.detectTags('山田さん 午後3:15\n了解です 既読'), ['会話']);
  assert.deepEqual(core.detectTags('件名: 打ち合わせの件\n宛先: a@example.com'), ['メール', '予定', 'URL']);
  assert.deepEqual(core.detectTags('〒100-0001 東京都千代田区千代田1-1'), ['住所・地図']);
  assert.deepEqual(core.detectTags('https://example.com/docs'), ['URL']);
  assert.deepEqual(core.detectTags(''), ['文字なし']);
  assert.deepEqual(core.detectTags('12:00 --- %%'), ['文字なし']);
  assert.deepEqual(core.detectTags('ただの文章です'), []);
});

test('{タグ} の規則: 最初のタグ、無ければ「その他」', () => {
  const ctx = { date: D(2026, 12, 1), title: 'x', tags: ['重複', 'エラー'] };
  assert.deepEqual(core.buildFolderParts('{タグ}/{年}', ctx), ['エラー', '2026']);
  assert.deepEqual(core.buildFolderParts('{タグ}', { ...ctx, tags: [] }), ['その他']);
  assert.ok(core.RULE_TOKENS.includes('{タグ}'));
});

test('重複の検出: 同じ中身（hash）か、見た目の近い画像（dHash）', () => {
  assert.equal(core.hammingHex('ff00', 'ff01'), 1);
  assert.equal(core.hammingHex('ffff', '0000'), 16);
  assert.equal(core.hammingHex('ff', 'fff'), Infinity);
  const gray = Array.from({ length: 72 }, (_, i) => (i * 37) % 255);
  const h = core.dHashFromGray(gray);
  assert.match(h, /^[0-9a-f]{16}$/);
  const items = [{ id: 'a', hash: 'H1', dhash: '0f0f0f0f0f0f0f0f' }, { id: 'b', hash: 'H2', dhash: h }];
  assert.equal(core.findDuplicate(items, { hash: 'H1' }).id, 'a');
  const near = h.slice(0, 15) + ((parseInt(h[15], 16) ^ 1).toString(16));
  assert.equal(core.findDuplicate(items, { hash: 'X', dhash: near }).id, 'b');
  assert.equal(core.findDuplicate(items, { hash: 'X', dhash: 'f0f0f0f0f0f0f0f0' }), null);
  // 真っ白な画像どうしは重複扱いしない
  assert.equal(core.findDuplicate([{ id: 'w', dhash: '0000000000000000' }], { dhash: '0000000000000000' }), null);
});

test('絞り込み: タグ・日付範囲・フォルダ・お気に入り・重複。件数の集計', () => {
  const items = [
    { id: 1, path: '/o/2026/12/a.png', tags: ['請求書', '金額'], takenAt: D(2026, 12, 1, 10).getTime(), favorite: true },
    { id: 2, path: '/o/2026/11/b.png', tags: ['エラー'], takenAt: D(2026, 11, 30, 23, 59).getTime() },
    { id: 3, path: '/o/2026/11/c.png', tags: ['エラー', '重複'], takenAt: D(2026, 11, 2).getTime() },
  ];
  const ids = (f) => core.filterItems(items, f, { outputDir: '/o' }).map((i) => i.id);
  assert.deepEqual(ids({}), [1, 2, 3]);
  assert.deepEqual(ids({ tags: ['エラー'] }), [2, 3]);
  assert.deepEqual(ids({ tags: ['エラー', '重複'] }), [3]);
  assert.deepEqual(ids({ from: '2026-11-30', to: '2026-11-30' }), [2]);
  assert.deepEqual(ids({ from: '2026-12-01' }), [1]);
  assert.deepEqual(ids({ folder: '2026/11' }), [2, 3]);
  assert.deepEqual(ids({ favorite: true }), [1]);
  assert.deepEqual(ids({ duplicates: true }), [3]);
  const f = core.facets(items, '/o');
  assert.deepEqual(f.tags, [{ tag: '請求書', count: 1 }, { tag: 'エラー', count: 2 }, { tag: '金額', count: 1 }, { tag: '重複', count: 1 }]);
  assert.deepEqual(f.folders, [{ folder: '2026/12', count: 1 }, { folder: '2026/11', count: 2 }]);
  assert.equal(f.favorite, 1);
  assert.equal(f.duplicates, 1);
  assert.equal(core.folderOf('/elsewhere/x.png', '/o'), '/elsewhere');
  assert.equal(core.folderOf('C:\\o\\2026\\01\\x.png', 'C:\\o'), '2026/01');
});

test('検索はタグも対象', () => {
  const items = [{ id: 1, name: 'a.png', ocrText: '', tags: ['請求書'] }, { id: 2, name: 'b.png', ocrText: '' }];
  assert.deepEqual(core.searchItems(items, '請求書').map((i) => i.id), [1]);
});

test('規則のプレビュー（整理先からの相対パス）', () => {
  const item = { name: '2026-12-01_1405_請求書の件.png', originalName: 'Screenshot.png', title: '請求書の件', tags: ['請求書'], takenAt: D(2026, 12, 1, 14, 5).getTime() };
  assert.deepEqual(core.plannedRelPath({ nameRule: '{タグ}_{日}', folderRule: '{年}' }, item), ['2026', '請求書_01.png']);
  assert.deepEqual(core.plannedRelPath({ nameRule: '{元の名前}', folderRule: '' }, item), ['Screenshot.png']);
});
