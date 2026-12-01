'use strict';
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { createWatcher, createOrganizer } = require('../src/organizer');
const store = require('../src/store');

function setup({ pro = false } = {}) {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'shotdana-test-'));
  const watchDir = path.join(root, 'in');
  const outputDir = path.join(root, 'out');
  fs.mkdirSync(watchDir);
  const data = store.defaults({ watchDir, outputDir });
  data.settings.pro = pro;
  const ocr = { recognize: async (f) => (path.basename(f).includes('inv') ? '14:05\n請 求 書 の 件\n本文' : '') };
  const org = createOrganizer({ data, ocr, now: () => new Date(2026, 11, 1, 15, 0) });
  return { root, watchDir, outputDir, data, org, cleanup: () => fs.rmSync(root, { recursive: true, force: true }) };
}

test('整理: OCR の語と撮影日時で名前を付け、年/月へ移動。undo で戻る', async () => {
  const t = setup();
  const src = path.join(t.watchDir, 'スクリーンショット 2026-11-30 9.07.00 inv.png');
  fs.writeFileSync(src, 'PNGDATA');
  const r = await t.org.organize(src);
  assert.equal(r.ok, true);
  assert.equal(r.item.path, path.join(t.outputDir, '2026', '11', '2026-11-30_0907_請求書の件.png'));
  assert.equal(fs.existsSync(src), false);
  assert.equal(fs.readFileSync(r.item.path, 'utf8'), 'PNGDATA');

  // 同じ名前になるものは番号付き
  const src2 = path.join(t.watchDir, 'スクリーンショット 2026-11-30 9.07.00 inv (2).png');
  fs.writeFileSync(src2, 'B');
  const r2 = await t.org.organize(src2);
  assert.equal(path.basename(r2.item.path), '2026-11-30_0907_請求書の件 (2).png');

  assert.equal(t.org.undo(r.item.id).ok, true);
  assert.equal(fs.readFileSync(src, 'utf8'), 'PNGDATA');
  assert.equal(t.data.items.length, 1);
  assert.equal(t.org.undoLast().ok, true);
  assert.equal(fs.existsSync(src2), true);
  // 空になった年/月フォルダは消える
  assert.equal(fs.existsSync(path.join(t.outputDir, '2026')), false);
  assert.equal(t.org.undoLast().ok, false);
  t.cleanup();
});

test('文字が読めない画像は「スクショ」、日付はファイルの更新日時', async () => {
  const t = setup();
  const src = path.join(t.watchDir, 'photo.png');
  fs.writeFileSync(src, 'x');
  const when = new Date(2025, 0, 2, 3, 4, 5);
  fs.utimesSync(src, when, when);
  const r = await t.org.organize(src);
  assert.equal(path.relative(t.outputDir, r.item.path), path.join('2025', '01', '2025-01-02_0304_スクショ.png'));
  t.cleanup();
});

test('無料版は 1 日 20 枚まで。超えた分はそのまま残す', async () => {
  const t = setup();
  for (let i = 0; i < 21; i++) fs.writeFileSync(path.join(t.watchDir, `s${i}.png`), String(i));
  const results = [];
  for (let i = 0; i < 21; i++) results.push(await t.org.organize(path.join(t.watchDir, `s${i}.png`)));
  assert.equal(results.filter((r) => r.ok).length, 20);
  assert.equal(results[20].reason, 'quota');
  assert.equal(fs.existsSync(path.join(t.watchDir, 's20.png')), true);
  assert.equal(t.data.skippedToday.count, 1);
  t.cleanup();
});

test('Pro は上限なし', async () => {
  const t = setup({ pro: true });
  for (let i = 0; i < 22; i++) {
    const f = path.join(t.watchDir, `s${i}.png`);
    fs.writeFileSync(f, String(i));
    assert.equal((await t.org.organize(f)).ok, true);
  }
  t.cleanup();
});

test('監視: 起動時にあったファイルは無視し、新しい画像だけを書き込み完了後に知らせる', async () => {
  const t = setup();
  fs.writeFileSync(path.join(t.watchDir, 'Screenshot old.png'), 'old');
  const found = [];
  const w = createWatcher({ intervalMs: 50, onFile: (f) => found.push(path.basename(f)), filter: (n) => /^Screenshot/.test(n) });
  w.start(t.watchDir);
  fs.writeFileSync(path.join(t.watchDir, 'Screenshot new.png'), 'new');
  fs.writeFileSync(path.join(t.watchDir, 'memo.txt'), 'x');
  fs.writeFileSync(path.join(t.watchDir, 'other.png'), 'x');
  await new Promise((r) => setTimeout(r, 400));
  assert.deepEqual(found, ['Screenshot new.png']);
  w.ignore('Screenshot back.png');
  fs.writeFileSync(path.join(t.watchDir, 'Screenshot back.png'), 'x');
  await new Promise((r) => setTimeout(r, 300));
  assert.deepEqual(found, ['Screenshot new.png']);
  assert.deepEqual(w.existing().map((f) => path.basename(f)).sort(), ['Screenshot back.png', 'Screenshot new.png', 'Screenshot old.png']);
  w.stop();
  t.cleanup();
});

test('保存と読み込み（壊れたファイルは既定値）', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shotdana-store-'));
  const f = path.join(dir, 'd.json');
  const d = store.defaults({ watchDir: '/w', outputDir: '/o' });
  d.items.push({ id: 'a', path: '/o/x.png', name: 'x.png' });
  store.save(f, d);
  const back = store.load(f, { watchDir: '/w2', outputDir: '/o2' });
  assert.equal(back.items.length, 1);
  assert.equal(back.settings.watchDir, '/w');
  fs.writeFileSync(f, '{broken');
  assert.equal(store.load(f, { watchDir: '/w2' }).settings.watchDir, '/w2');
  fs.rmSync(dir, { recursive: true, force: true });
});

test('重複: 同じ中身の画像は「重複」タグが付き、元の項目を指す', async () => {
  const t = setup();
  const crypto = require('node:crypto');
  const { createOrganizer: mk } = require('../src/organizer');
  const org = mk({ data: t.data, ocr: { recognize: async () => 'Error: failed' }, fingerprint: (f) => ({ hash: crypto.createHash('sha256').update(fs.readFileSync(f)).digest('hex') }), now: () => new Date(2026, 11, 1) });
  fs.writeFileSync(path.join(t.watchDir, 'a.png'), 'SAME');
  fs.writeFileSync(path.join(t.watchDir, 'b.png'), 'SAME');
  fs.writeFileSync(path.join(t.watchDir, 'c.png'), 'OTHER');
  const a = await org.organize(path.join(t.watchDir, 'a.png'));
  const b = await org.organize(path.join(t.watchDir, 'b.png'));
  const c = await org.organize(path.join(t.watchDir, 'c.png'));
  assert.deepEqual(a.item.tags, ['エラー']);
  assert.deepEqual(b.item.tags, ['エラー', '重複']);
  assert.equal(b.item.duplicateOf, a.item.id);
  assert.equal(c.item.duplicateOf, null);
  t.cleanup();
});

test('一括リネーム・一括移動・名前の変更は操作ごとに元に戻せる', async () => {
  const t = setup();
  const ids = [];
  for (const n of ['スクリーンショット 2026-11-30 9.07.00 inv.png', 'スクリーンショット 2026-12-01 10.00.00.png']) {
    fs.writeFileSync(path.join(t.watchDir, n), n);
    ids.push((await t.org.organize(path.join(t.watchDir, n))).item.id);
  }
  const before = t.data.items.map((i) => i.path);
  const r = t.org.applyRules(ids, { nameRule: '{タグ}_{年}{月}{日}', folderRule: 'まとめ' });
  assert.equal(r.count, 2);
  assert.deepEqual(t.data.items.map((i) => path.relative(t.outputDir, i.path)).sort(), [path.join('まとめ', '請求書_20261130.png'), path.join('まとめ', '文字なし_20261201.png')].sort());
  // 規則どおりなら何もしない
  assert.equal(t.org.applyRules(ids, { nameRule: '{タグ}_{年}{月}{日}', folderRule: 'まとめ' }).count, 0);
  const u = t.org.undoOp(r.opId);
  assert.equal(u.done, 2);
  assert.deepEqual(t.data.items.map((i) => i.path), before);
  assert.equal(fs.existsSync(path.join(t.outputDir, 'まとめ')), false);

  const dest = path.join(t.root, 'archive');
  const m = t.org.moveTo([ids[0]], dest);
  assert.equal(fs.existsSync(path.join(dest, '2026-11-30_0907_請求書の件.png')), true);
  assert.equal(t.org.rename(ids[0], '大事な請求書/控え').name, '大事な請求書 控え.png');
  assert.equal(fs.existsSync(path.join(dest, '大事な請求書 控え.png')), true);
  // 直前（名前の変更）→ 移動 の順に戻る
  assert.equal(t.org.undoLast().ok, true);
  assert.equal(fs.existsSync(path.join(dest, '2026-11-30_0907_請求書の件.png')), true);
  assert.equal(t.org.undoOp(m.opId).ok, true);
  assert.deepEqual(t.data.items.map((i) => i.path), before);
  assert.equal(t.org.undoOp(m.opId).ok, false);
  // 操作の履歴が残っている（整理 2 件 + 一括リネーム + 移動 + 名前の変更）
  assert.deepEqual(t.data.ops.map((o) => o.kind), ['organize', 'organize', 'rename', 'move', 'rename']);
  t.cleanup();
});

test('編集した画像は隣に保存され、元に戻すと消える。お気に入り・タグ・ゴミ箱', async () => {
  const t = setup();
  fs.writeFileSync(path.join(t.watchDir, 'inv.png'), 'x');
  const { item } = await t.org.organize(path.join(t.watchDir, 'inv.png'));
  const e = await t.org.addEdited(item.id, Buffer.from('EDITED'));
  assert.equal(path.dirname(e.item.path), path.dirname(item.path));
  assert.match(e.item.name, /_編集\.png$/);
  assert.equal(e.item.editedFrom, item.id);
  assert.equal(t.org.undoLast().ok, true);
  assert.equal(fs.existsSync(e.item.path), false);
  assert.equal(t.data.items.length, 1);

  t.org.setFavorite([item.id], true);
  assert.equal(t.data.items[0].favorite, true);
  t.org.setTags(item.id, ['請求書', ' 経理 ', '経理', '']);
  assert.deepEqual(t.data.items[0].tags, ['請求書', '経理']);

  const trashed = [];
  const r = await t.org.trash([item.id], async (p) => { trashed.push(p); fs.unlinkSync(p); });
  assert.equal(r.count, 1);
  assert.equal(t.data.items.length, 0);
  assert.equal(trashed.length, 1);
  t.cleanup();
});

test('処理中のファイルは isBusy で分かる（見張りと一括処理の二重処理を防ぐ）', async () => {
  const t = setup();
  const { createOrganizer: mk, listImages } = require('../src/organizer');
  let release;
  const org = mk({ data: t.data, ocr: { recognize: () => new Promise((r) => { release = r; }) }, now: () => new Date(2026, 11, 1) });
  const f = path.join(t.watchDir, 'Screenshot a.png');
  fs.writeFileSync(f, 'x');
  fs.writeFileSync(path.join(t.watchDir, 'memo.txt'), 'x');
  assert.deepEqual(listImages(t.watchDir), [f]);
  const p = org.organize(f);
  assert.equal(org.isBusy(f), true);
  assert.equal((await org.organize(f)).reason, 'busy');
  release('');
  assert.equal((await p).ok, true);
  assert.equal(org.isBusy(f), false);
  assert.equal(t.data.items.length, 1);
  t.cleanup();
});
