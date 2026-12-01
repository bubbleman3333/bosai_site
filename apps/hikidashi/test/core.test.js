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

// ---------------------------------------------------------------- v0.2.0

const { migrate, CURRENT_SCHEMA } = require('../src/migrate');
const { resolveConfig } = require('../src/config');
const { verifyLicense } = require('../src/license');
const platform = require('../src/platform');

test('画像の履歴: 同じ画像は先頭へ、無料版は画像 5 件まで（ピン留めは残る）', () => {
  let h = [];
  const img = (n) => ({ hash: `h${n}`, width: 10, height: 10, file: `images/${n}.png`, thumb: 'data:' });
  let r = C.addImageToHistory(h, img(0), { now: 1 });
  h = C.togglePin(r.history, r.history[0].id);
  for (let i = 1; i <= 6; i++) h = C.addImageToHistory(h, img(i), { now: 1 + i }).history;
  h = C.addToHistory(h, 'text', { now: 10 });
  const imgs = h.filter((x) => x.type === 'image');
  assert.equal(imgs.length, 6); // ピン 1 + 直近 5
  assert.ok(imgs.some((x) => x.hash === 'h0' && x.pinned));
  assert.ok(!imgs.some((x) => x.hash === 'h1'));
  r = C.addImageToHistory(h, img(3), { now: 20 });
  assert.equal(r.history[0].hash, 'h3');
  assert.equal(r.history.filter((x) => x.hash === 'h3').length, 1);
  r = C.addImageToHistory(h, img(9), { now: 30 });
  assert.deepEqual(r.removed.map((x) => x.hash), ['h2']);
  assert.equal(C.addToHistory(h, 'text').filter((x) => x.text === 'text').length, 1);
});

test('保存期間: 古いものは消えるがピン留めは残る。0 は無期限', () => {
  const now = 100 * C.DAY_MS;
  const h = [{ id: 'a', at: now - 2 * C.DAY_MS }, { id: 'b', at: now - 10 * C.DAY_MS }, { id: 'c', at: now - 10 * C.DAY_MS, pinned: true }];
  assert.deepEqual(C.pruneByAge(h, 7, now).map((x) => x.id), ['a', 'c']);
  assert.equal(C.pruneByAge(h, 0, now), h);
  assert.equal(C.pruneByAge(h, 30, now), h);
});

test('ピン留めのフォルダと絞り込み', () => {
  let h = [{ id: '1', text: 'a', at: 1 }, { id: '2', text: 'b', at: 2 }, { id: '3', type: 'image', text: '', width: 1, height: 1, at: 3 }];
  h = C.setPinFolder(h, '2', '  仕事  ');
  assert.equal(h[1].pinned, true);
  assert.equal(h[1].folder, '仕事');
  assert.deepEqual(C.folderNames(h), ['仕事']);
  assert.deepEqual(C.filterHistory(h, 'folder:仕事').map((x) => x.id), ['2']);
  assert.deepEqual(C.filterHistory(h, 'images').map((x) => x.id), ['3']);
  assert.deepEqual(C.filterHistory(h, 'all').map((x) => x.id), ['2', '1', '3']);
  h = C.togglePin(h, '2');
  assert.equal(h[1].pinned, false);
  assert.equal(h[1].folder, '');
  assert.deepEqual(C.search(h, '画像').map((x) => x.id), ['3']);
});

test('変換: 全角⇔半角・大小・改行・空白・引用・かな', () => {
  assert.equal(C.transformText('ABC 123 ｶﾞｷﾞ', 'full'), 'ＡＢＣ　１２３　ガギ');
  assert.equal(C.transformText('ＡＢＣ　１２３', 'half'), 'ABC 123');
  assert.equal(C.transformText('Hello', 'upper'), 'HELLO');
  assert.equal(C.transformText('Hello', 'lower'), 'hello');
  assert.equal(C.transformText('お世話に\nなっております\nThank\nyou', 'oneline'), 'お世話になっております Thank you');
  assert.equal(C.transformText('  a  \n　b　\n', 'trim'), 'a\nb');
  assert.equal(C.transformText('a\n\n \nb', 'blank'), 'a\nb');
  assert.equal(C.transformText('x', 'dquote'), '"x"');
  assert.equal(C.transformText('x', 'kagi'), '「x」');
  assert.equal(C.transformText('a\nb', 'mailquote'), '> a\n> b');
  assert.equal(C.transformText('ひらがなカタカナ', 'katakana'), 'ヒラガナカタカナ');
  assert.equal(C.transformText('ひらがなカタカナ', 'hiragana'), 'ひらがなかたかな');
  assert.throws(() => C.transformText('x', 'nope'));
});

test('記録しない: カード番号・パスワードらしいもの・除外パターン・除外アプリ', () => {
  assert.equal(C.looksLikeCardNumber('4111 1111 1111 1111'), true);
  assert.equal(C.looksLikeCardNumber('4111-1111-1111-1111'), true);
  assert.equal(C.looksLikeCardNumber('４１１１１１１１１１１１１１１１'), true);
  assert.equal(C.looksLikeCardNumber('4111 1111 1111 1112'), false); // チェックディジット違い
  assert.equal(C.looksLikeCardNumber('03-1234-5678'), false);
  assert.equal(C.looksLikeCardNumber('0000000000000000'), false);
  assert.equal(C.looksLikePassword('Tr0ub4dor&3'), true);
  assert.equal(C.looksLikePassword('xK9#mP2$'), true);
  for (const s of ['password', 'hello world', 'https://Example.com/A1', 'Taro.Yamada@example.com', '123e4567-e89b-12d3-a456-426614174000', '会議室A-12です', 'short1A', '/usr/Local/bin1']) {
    assert.equal(C.looksLikePassword(s), false, s);
  }
  const settings = { skipCardNumbers: true, skipPasswordLike: false, excludePatterns: '社外秘\n/^PW:/i\n/[/' };
  assert.equal(C.skipReason('4111111111111111', settings), 'card');
  assert.equal(C.skipReason('Tr0ub4dor&3', settings), null);
  assert.equal(C.skipReason('Tr0ub4dor&3', { ...settings, skipPasswordLike: true }), 'password');
  assert.equal(C.skipReason('これは社外秘です', settings), 'pattern');
  assert.equal(C.skipReason('pw: abc', settings), 'pattern');
  assert.equal(C.skipReason('ふつうの文', settings), null);
  assert.equal(C.isExcludedApp('1Password 8', '1password\nkeepass'), true);
  assert.equal(C.isExcludedApp('KeePassXC', '1password\nkeepass'), true);
  assert.equal(C.isExcludedApp('Safari', '1password\n\n'), false);
  assert.equal(C.isExcludedApp(null, 'x'), false);
});

test('変数: 明日・来週の月曜・次の金曜・月末・日付±・時刻±・書式・連番・選択', () => {
  const now = new Date(2026, 11, 1, 9, 5); // 2026/12/01 火曜
  const x = (b, o = {}) => C.expandTemplate(b, { now, ...o });
  assert.equal(x('{明日}'), '2026/12/02');
  assert.equal(x('{明後日}'), '2026/12/03');
  assert.equal(x('{昨日}'), '2026/11/30');
  assert.equal(x('{来週の月曜}'), '2026/12/07');
  assert.equal(x('{来週月曜日}'), '2026/12/07');
  assert.equal(x('{今週の金曜}'), '2026/12/04');
  assert.equal(x('{今週の日曜}'), '2026/12/06');
  assert.equal(x('{先週の月曜}'), '2026/11/23');
  assert.equal(x('{次の火曜}'), '2026/12/08');
  assert.equal(x('{次の水曜}'), '2026/12/02');
  assert.equal(x('{月末}'), '2026/12/31');
  assert.equal(x('{来月末}'), '2027/01/31');
  assert.equal(x('{来月初}'), '2027/01/01');
  assert.equal(x('{日付+3日}'), '2026/12/04');
  assert.equal(x('{日付-1週}'), '2026/11/24');
  assert.equal(x('{日付+3か月}'), '2027/03/01');
  assert.equal(x('{日付+1年}'), '2027/12/01');
  assert.equal(C.expandTemplate('{日付+1か月}', { now: new Date(2026, 0, 31) }), '2026/02/28');
  assert.equal(x('{時刻+1時間}'), '10:05');
  assert.equal(x('{時刻-10分}'), '08:55');
  assert.equal(C.expandTemplate('{時刻+1時間}', { now: new Date(2026, 11, 31, 23, 30) }), '00:30');
  assert.equal(x('{明日:M月D日(曜)}'), '12月2日(水)');
  assert.equal(x('{日付:YYYY-MM-DD}'), '2026-12-01');
  assert.equal(x('{時刻+1時間:H時mm分}'), '10時05分');
  assert.equal(x('No.{連番}', { counter: 7 }), 'No.7');
  assert.equal(x('{連番:3}', { counter: 7 }), '007');
  assert.equal(x('{選択:午前|午後}'), '午前');
  assert.equal(x('{選択:午前|午後}', { inputs: { '選択:午前|午後': '午後' } }), '午後');
  assert.equal(x('{入力:名前}', { inputs: { '入力:名前': '佐藤' } }), '佐藤');
  assert.equal(x('{日付}{時刻}{曜日}{わからない}{来週の祝日}'), '2026/12/0109:05火{わからない}{来週の祝日}');
});

test('使うときに聞く欄: 入力と選択', () => {
  assert.deepEqual(C.templateFields('{入力:名前} {選択:A|B｜C} {入力:名前}').map((f) => [f.kind, f.key, f.options]), [
    ['input', '入力:名前', undefined], ['choice', '選択:A|B｜C', ['A', 'B', 'C']],
  ]);
  assert.equal(C.templateUsesCounter('No.{連番:3}'), true);
  assert.equal(C.templateUsesCounter('{日付}'), false);
});

test('定型文: 並べ替え・よく使う順・フォルダ・使用回数と連番', () => {
  let t = [{ id: 'a', body: 'A', folder: '' }, { id: 'b', body: 'B {連番}', folder: '仕事' }, { id: 'c', body: 'C', folder: '仕事' }];
  assert.deepEqual(C.moveItem(t, 'c', 'a').map((x) => x.id), ['c', 'a', 'b']);
  assert.deepEqual(C.moveItem(t, 'a', 'c').map((x) => x.id), ['b', 'c', 'a']);
  assert.equal(C.moveItem(t, 'a', 'zzz'), t);
  assert.deepEqual(C.moveBy(t, 'b', -1).map((x) => x.id), ['b', 'a', 'c']);
  assert.equal(C.moveBy(t, 'a', -1), t);
  t = C.markTemplateUsed(t, 'c', 5);
  t = C.markTemplateUsed(t, 'b', 6);
  t = C.markTemplateUsed(t, 'b', 7);
  assert.equal(t[1].uses, 2);
  assert.equal(t[1].counter, 2);
  assert.equal(t[2].counter, undefined);
  assert.deepEqual(C.sortTemplates(t, { sort: 'frequent' }).map((x) => x.id), ['b', 'c', 'a']);
  assert.deepEqual(C.sortTemplates(t, { sort: 'manual', folder: '仕事' }).map((x) => x.id), ['b', 'c']);
});

test('定型文の書き出しと読み込み: 重複は飛ばし、無料版の上限を守る', () => {
  const cur = [{ id: '1', name: 'A', body: 'a', folder: '' }];
  const json = JSON.parse(JSON.stringify(C.exportTemplates([...cur, { id: '2', name: 'B', body: 'b', folder: '仕事', uses: 3 }])));
  assert.equal(json.app, 'hikidashi');
  assert.deepEqual(json.templates[1], { name: 'B', body: 'b', folder: '仕事' });
  let r = C.importTemplates(cur, json);
  assert.equal(r.added, 1);
  assert.equal(r.duplicate, 1);
  assert.equal(r.templates[1].folder, '仕事');
  assert.equal(r.templates[1].uses, 0);
  r = C.importTemplates(cur, { templates: [{ name: 'X', body: 'x' }, { name: 'Y', body: 'y' }, { name: '', body: 'z' }, 'bad'] }, { maxTotal: 2 });
  assert.deepEqual([r.added, r.overLimit, r.invalid], [1, 1, 2]);
  assert.equal(C.importTemplates(cur, { foo: 1 }).ok, false);
  assert.equal(C.importTemplates(cur, [{ name: 'Z', body: 'z' }]).added, 1);
});

test('ショートカット: キー入力からアクセラレータを作り、表示用に整える', () => {
  const ev = (code, mods = {}) => ({ code, key: code, ctrlKey: false, metaKey: false, altKey: false, shiftKey: false, ...mods });
  assert.deepEqual(C.acceleratorFromKeyEvent(ev('KeyV', { ctrlKey: true, shiftKey: true }), 'win32'), { accelerator: 'Control+Shift+V' });
  assert.deepEqual(C.acceleratorFromKeyEvent(ev('Digit1', { metaKey: true, altKey: true }), 'darwin'), { accelerator: 'Command+Alt+1' });
  assert.deepEqual(C.acceleratorFromKeyEvent(ev('Space', { altKey: true }), 'linux'), { accelerator: 'Alt+Space' });
  assert.deepEqual(C.acceleratorFromKeyEvent(ev('F9'), 'win32'), { accelerator: 'F9' });
  assert.ok(C.acceleratorFromKeyEvent(ev('KeyV', { shiftKey: true }), 'win32').error);
  assert.ok(C.acceleratorFromKeyEvent(ev('KeyV'), 'win32').error);
  assert.ok(C.acceleratorFromKeyEvent(ev('Enter', { ctrlKey: true }), 'win32').error);
  assert.equal(C.acceleratorFromKeyEvent({ code: 'ShiftLeft', key: 'Shift', shiftKey: true }, 'win32').pending, true);
  assert.equal(C.formatAccelerator('CommandOrControl+Shift+V', 'win32'), 'Ctrl + Shift + V');
  assert.equal(C.formatAccelerator('CommandOrControl+Shift+V', 'darwin'), '⌘ ⇧ V');
  assert.equal(C.formatAccelerator('Control+Alt+Space', 'linux'), 'Ctrl + Alt + Space');
});

test('ウィンドウの位置: マウスの近く、画面からはみ出さない', () => {
  const area = { x: 0, y: 0, width: 1920, height: 1040 };
  const size = { width: 560, height: 700 };
  assert.deepEqual(C.placeNear({ x: 100, y: 100 }, size, area), { x: 112, y: 112 });
  assert.deepEqual(C.placeNear({ x: 1900, y: 1000 }, size, area), { x: 1328, y: 340 });
  assert.deepEqual(C.placeNear({ x: 2000, y: 50 }, size, { x: 1920, y: 0, width: 1280, height: 1000 }), { x: 2012, y: 62 });
  assert.deepEqual(C.placeNear({ x: 10, y: 10 }, { width: 900, height: 900 }, { x: 0, y: 0, width: 800, height: 600 }), { x: 0, y: 0 });
});

test('ライセンス: Gumroad の応答の判定、オフラインの猶予', () => {
  assert.deepEqual(C.evaluateLicenseResponse({ success: true, uses: 1, purchase: { email: 'a@b.c' } }), { valid: true, email: 'a@b.c' });
  assert.equal(C.evaluateLicenseResponse({ success: false, message: 'That license does not exist for the provided product.' }).valid, false);
  assert.equal(C.evaluateLicenseResponse({ success: true, purchase: { refunded: true } }).valid, false);
  assert.equal(C.evaluateLicenseResponse({ success: true, purchase: { chargebacked: true } }).valid, false);
  assert.equal(C.evaluateLicenseResponse({ success: true, purchase: { subscription_cancelled_at: '2026-01-01' } }).valid, false);
  assert.equal(C.evaluateLicenseResponse({ success: true, uses: 6, purchase: {} }, { maxUses: 5 }).valid, false);
  assert.equal(C.evaluateLicenseResponse(null).valid, false);
  const now = 1000 * C.DAY_MS;
  const lic = { key: 'K', status: 'active', lastOkAt: now - 13 * C.DAY_MS };
  assert.equal(C.isProActive(lic, now), true);
  assert.equal(C.graceDaysLeft(lic, now), 1);
  assert.equal(C.isProActive({ ...lic, lastOkAt: now - 15 * C.DAY_MS }, now), false);
  assert.equal(C.isProActive({ ...lic, status: 'invalid' }, now), false);
  assert.equal(C.isProActive(null, now), false);
  assert.equal(C.needsRecheck({ ...lic, lastCheckAt: now - 1000 }, now), false);
  assert.equal(C.needsRecheck({ ...lic, lastCheckAt: now - 2 * C.DAY_MS }, now), true);
});

test('ライセンス: verifyLicense は送る内容と、通信失敗・無効・有効を区別する', async () => {
  let sent;
  const ok = await verifyLicense({
    productId: 'P', key: 'K', increment: true, endpoint: 'https://x/verify', maxUses: 5,
    fetchImpl: async (url, init) => { sent = { url, body: String(init.body) }; return { status: 200, json: async () => ({ success: true, uses: 1, purchase: { email: 'e' } }) }; },
  });
  assert.deepEqual(ok, { network: true, valid: true, email: 'e' });
  assert.equal(sent.url, 'https://x/verify');
  assert.match(sent.body, /product_id=P&license_key=K&increment_uses_count=true/);
  const bad = await verifyLicense({ productId: 'P', key: 'K', endpoint: 'u', fetchImpl: async () => ({ status: 404, json: async () => ({ success: false, message: 'nope' }) }) });
  assert.deepEqual(bad, { network: true, valid: false, reason: 'nope' });
  const off = await verifyLicense({ productId: 'P', key: 'K', endpoint: 'u', fetchImpl: async () => { throw new Error('offline'); } });
  assert.equal(off.network, false);
  const down = await verifyLicense({ productId: 'P', key: 'K', endpoint: 'u', fetchImpl: async () => ({ status: 503, json: async () => ({}) }) });
  assert.equal(down.network, false);
});

test('設定ファイルの定数: パッケージ版は環境変数で変えられない', () => {
  const env = { HIKIDASHI_GUMROAD_PRODUCT_ID: 'X', HIKIDASHI_PURCHASE_URL: 'https://p' };
  assert.equal(resolveConfig({ isPackaged: true, env }).GUMROAD_PRODUCT_ID, '');
  assert.equal(resolveConfig({ isPackaged: false, env }).GUMROAD_PRODUCT_ID, 'X');
  assert.equal(resolveConfig({ isPackaged: false, env: {} }).LICENSE_VERIFY_URL, 'https://api.gumroad.com/v2/licenses/verify');
});

test('移行: v0.1（schemaVersion 1）のデータを壊さずに最新の形にする', () => {
  const v1 = {
    schemaVersion: 1,
    history: [{ id: 'h1', text: 'こんにちは', at: 5, pinned: true }, { id: 'h2', text: 'x', at: 4, pinned: false }, { bad: 1 }, null],
    templates: [{ id: 't1', name: '挨拶', body: '{入力:名前} 様' }, { id: 't2', body: 'no name' }, { name: 'no body' }],
    settings: { halfWidthOnCopy: true, paused: false, shortcut: 'CommandOrControl+Shift+V', pro: false, launched: true },
  };
  const before = JSON.stringify(v1);
  const d = migrate(v1);
  assert.equal(JSON.stringify(v1), before); // 元は変えない
  assert.equal(d.schemaVersion, CURRENT_SCHEMA);
  assert.deepEqual(d.history.map((h) => [h.id, h.type, h.text, h.pinned, h.folder]), [['h1', 'text', 'こんにちは', true, ''], ['h2', 'text', 'x', false, '']]);
  assert.deepEqual(d.templates.map((t) => [t.id, t.name, t.folder, t.uses, t.counter]), [['t1', '挨拶', '', 0, 0], ['t2', '（名前なし）', '', 0, 0]]);
  assert.equal(d.settings.halfWidthOnCopy, true);
  assert.equal(d.settings.launched, true);
  assert.equal(d.settings.autoPaste, false);
  assert.equal(d.settings.skipCardNumbers, true);
  assert.equal(d.settings.onboarded, false);
  assert.equal('pro' in d.settings, false);
  assert.equal(d.license.status, 'none');
  // 2 回移行しても同じ
  assert.deepEqual(migrate(JSON.parse(JSON.stringify(d))), d);
});

test('移行: おかしな値は既定値に、未来の版の知らない項目は残す', () => {
  const d = migrate({ schemaVersion: 9, settings: { theme: 'pink', windowPosition: 3, retentionDays: '7', shortcut: '  ' }, license: { status: 'hacked', key: 1 }, futureThing: { a: 1 }, templates: 'x' });
  assert.equal(d.settings.theme, 'system');
  assert.equal(d.settings.windowPosition, 'cursor');
  assert.equal(d.settings.retentionDays, 0);
  assert.equal(d.settings.shortcut, 'CommandOrControl+Shift+V');
  assert.equal(d.license.status, 'none');
  assert.equal(d.license.key, '');
  assert.deepEqual(d.futureThing, { a: 1 });
  assert.equal(d.schemaVersion, 9);
  assert.ok(d.templates.length > 0);
  assert.deepEqual(migrate(null).history, []);
});

test('保存: v1 のファイルを読むと移行前の控えを残す。壊れたファイルも控えを残す', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hk-'));
  const file = path.join(dir, 'hikidashi.json');
  const v1 = { schemaVersion: 1, history: [{ id: 'a', text: 'A', at: 1, pinned: false }], templates: [], settings: { pro: false } };
  fs.writeFileSync(file, JSON.stringify(v1));
  const d = store.load(file);
  assert.equal(d.schemaVersion, CURRENT_SCHEMA);
  assert.deepEqual(d.templates, []);
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'hikidashi.v1.bak.json'), 'utf8')), v1);
  store.save(file, d);
  assert.deepEqual(store.load(file), d);
  fs.writeFileSync(file, 'not json');
  store.load(file);
  assert.ok(fs.readdirSync(dir).some((f) => f.startsWith('hikidashi.broken-')));
});

test('自動貼り付け: OS ごとの対応と説明', () => {
  assert.equal(platform.pasteSupport({ platform: 'win32', env: {} }).supported, true);
  const mac = platform.pasteSupport({ platform: 'darwin', env: {}, trusted: false });
  assert.equal(mac.supported, false);
  assert.equal(mac.needsPermission, true);
  assert.match(mac.note, /アクセシビリティ/);
  assert.equal(platform.pasteSupport({ platform: 'darwin', env: {}, trusted: true }).method, 'osascript');
  const linux = platform.pasteSupport({ platform: 'linux', env: { XDG_SESSION_TYPE: 'x11' } });
  assert.equal(linux.supported, platform.hasCommand('xdotool'));
  assert.ok(linux.note.length > 0);
  assert.equal(platform.pasteSupport({ platform: 'freebsd', env: {} }).supported, false);
});

test('自動起動（Linux）: autostart の .desktop を作って消す', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hk-as-'));
  const env = { HIKIDASHI_AUTOSTART_DIR: dir };
  platform.setLinuxAutostart(true, { exec: '"/opt/Hikidashi.AppImage" --hidden', env });
  assert.equal(platform.getLinuxAutostart(env), true);
  assert.match(fs.readFileSync(platform.linuxAutostartFile(env), 'utf8'), /Exec="\/opt\/Hikidashi.AppImage" --hidden/);
  platform.setLinuxAutostart(false, { env });
  assert.equal(platform.getLinuxAutostart(env), false);
});
