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
