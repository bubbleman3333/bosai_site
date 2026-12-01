'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/core');
const store = require('../src/store');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

test('履歴: 新しいものが先頭、同じ文字は重複せず先頭へ', () => {
  let h = [];
  h = C.addToHistory(h, 'a', { now: 1 });
  h = C.addToHistory(h, 'b', { now: 2 });
  h = C.addToHistory(h, 'a', { now: 3 });
  assert.deepEqual(h.map((x) => x.text), ['a', 'b']);
  assert.equal(h[0].at, 3);
});

test('履歴: 空白だけ・長すぎる文字・文字列以外は無視', () => {
  const h = [];
  assert.equal(C.addToHistory(h, '   \n'), h);
  assert.equal(C.addToHistory(h, 'x'.repeat(C.MAX_TEXT_LENGTH + 1)), h);
  assert.equal(C.addToHistory(h, null), h);
});

test('履歴: 上限を超えたら古いものから消えるが、ピン留めは残る', () => {
  let h = [];
  h = C.addToHistory(h, 'old', { limit: 2, now: 1 });
  h = C.togglePin(h, h[0].id);
  for (const t of ['1', '2', '3']) h = C.addToHistory(h, t, { limit: 2 });
  assert.deepEqual(h.map((x) => x.text).sort(), ['2', '3', 'old']);
});

test('検索: 複数語は AND、全角半角・大小文字を無視', () => {
  const items = [{ text: 'Hello ＷＯＲＬＤ' }, { text: 'hello there' }, { text: 'world' }];
  assert.deepEqual(C.search(items, 'hello world').map((x) => x.text), ['Hello ＷＯＲＬＤ']);
  assert.equal(C.search(items, '  ').length, 3);
});

test('半角化: 英数字・記号・全角スペース。カタカナはそのまま', () => {
  assert.equal(C.toHalfWidth('ＡＢＣ　１２３！＠カタカナ'), 'ABC 123!@カタカナ');
});

test('定型文: 日付・時刻・曜日・クリップボード・入力を展開し、知らない変数は残す', () => {
  const now = new Date(2026, 11, 1, 9, 5);
  const out = C.expandTemplate('{入力:名前} 様 {日付}({曜日}) {時刻} {クリップボード} {不明}', { now, clipboard: 'X', inputs: { 名前: '山田' } });
  assert.equal(out, '山田 様 2026/12/01(火) 09:05 X {不明}');
});

test('定型文: 入力欄のラベルは重複なし・出現順、全角コロンも可', () => {
  assert.deepEqual(C.templateInputs('{入力:会社} {入力：名前} {入力:会社}'), ['会社', '名前']);
});

test('無料版の上限', () => {
  const five = Array.from({ length: C.FREE_TEMPLATE_LIMIT }, (_, i) => ({ id: String(i) }));
  assert.equal(C.canAddTemplate(five, false), false);
  assert.equal(C.canAddTemplate(five, true), true);
  assert.equal(C.historyLimit(false), C.FREE_HISTORY_LIMIT);
});

test('保存: 壊れたファイルは既定値、欠けた設定は補う、往復できる', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hk-'));
  const file = path.join(dir, 'd.json');
  fs.writeFileSync(file, '{broken');
  assert.deepEqual(store.load(file).history, []);
  fs.writeFileSync(file, JSON.stringify({ history: [{ text: 'a' }, 3], settings: { paused: true } }));
  const d = store.load(file);
  assert.equal(d.history.length, 1);
  assert.equal(d.settings.paused, true);
  assert.equal(d.settings.halfWidthOnCopy, false);
  store.save(file, d);
  assert.deepEqual(store.load(file).history, d.history);
});
