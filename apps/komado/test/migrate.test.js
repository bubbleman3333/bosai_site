'use strict';
// 保存データの移行・読み込み・バックアップの確認
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const M = require('../src/migrate');
const store = require('../src/store');

test('空・壊れた値は既定値になる', () => {
  for (const raw of [null, 'x', 42, []]) {
    const d = M.migrate(raw);
    assert.equal(d.schemaVersion, M.CURRENT_SCHEMA);
    assert.equal(d.projects.length, 1);
    assert.deepEqual(d.sessions, []);
    assert.equal(d.timer.status, 'idle');
    assert.equal(d.settings.focusMin, 25);
  }
});

test('版の番号がない古いデータ（試作版）も、分かる項目は引き継ぐ', () => {
  const raw = {
    projects: [{ id: 'p1', name: '仕事', color: 'red', rate: '3000' }, { id: 'p1', name: '重複' }, { name: 'IDなし' }],
    tasks: [{ id: 't1', title: '  資料  ', projectId: 'p1', estimateMin: 30 }, { title: 'IDなし' }],
    sessions: [{ end: 2000_000, durationMs: 1500_000, taskId: 't1' }, { end: 1000_000, durationMs: 600_000 }, { end: 5, durationMs: 0 }, { durationMs: 10 }],
    settings: { focusMin: 50, theme: 'neon', miniOpacity: 5, sound: 'rain', goalMin: '300' },
    currentTaskId: 't1',
  };
  const d = M.migrate(raw);
  assert.equal(d.projects.length, 1);
  assert.equal(d.projects[0].color, '#e8664f'); // 色の形が違うので既定の色
  assert.equal(d.projects[0].rate, 0); // 文字の時給は読まない
  assert.equal(d.tasks.length, 1);
  assert.equal(d.tasks[0].title, '資料');
  assert.equal(d.sessions.length, 2);
  assert.ok(d.sessions[0].end < d.sessions[1].end); // 時刻順にそろえる
  assert.equal(d.sessions[0].mode, 'pomodoro');
  assert.equal(d.settings.focusMin, 50);
  assert.equal(d.settings.theme, 'system');
  assert.equal(d.settings.miniOpacity, 1); // 範囲に収める
  assert.equal(d.settings.sound, 'rain');
  assert.equal(d.settings.goalMin, 240); // 型が違うので既定値
  assert.equal(d.currentTaskId, 't1');
  assert.equal(d.timer.durationMs, 50 * 60_000); // 集中の長さに合わせる
});

test('未来の版で増えた項目は消さない。走っていたタイマーは引き継ぐ', () => {
  const timer = { status: 'running', mode: 'pomodoro', phase: 'short', durationMs: 300_000, elapsedBefore: 0, runStartedAt: 123, startedAt: 123, cycle: 2, taskId: '', customMin: 50 };
  const d = M.migrate({ schemaVersion: 9, futureThing: { a: 1 }, timer, license: { key: 'K', status: 'active', lastOkAt: 5 } });
  assert.equal(d.schemaVersion, 9);
  assert.deepEqual(d.futureThing, { a: 1 });
  assert.equal(d.timer.status, 'running');
  assert.equal(d.timer.phase, 'short');
  assert.equal(d.license.status, 'active');
  assert.equal(M.migrate({ timer: { ...timer, status: 'flying' } }).timer.status, 'idle');
  assert.equal(M.needsMigration({ schemaVersion: M.CURRENT_SCHEMA }), false);
  assert.equal(M.needsMigration({}), true);
});

test('migrate は元のオブジェクトを変更しない', () => {
  const raw = { settings: { focusMin: 999 }, tasks: [{ id: 't', title: 'x' }] };
  const copy = structuredClone(raw);
  M.migrate(raw);
  assert.deepEqual(raw, copy);
});

test('バックアップの形の確認', () => {
  assert.equal(M.validateBackup({ app: 'komado', data: { sessions: [], tasks: [] } }), '');
  assert.equal(M.validateBackup({ sessions: [], tasks: [] }), '');
  assert.notEqual(M.validateBackup({ hello: 1 }), '');
  assert.notEqual(M.validateBackup({ app: 'komado', data: { sessions: 'x', tasks: [] } }), '');
  assert.notEqual(M.validateBackup([1]), '');
});

test('store: 保存→読み込み、壊れたファイルは残して既定値、古い版は .bak を一度だけ残す', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'komado-store-'));
  try {
    const file = path.join(dir, 'komado.json');
    assert.equal(store.load(file).projects.length, 1); // ファイルがない
    const d = M.defaults();
    d.tasks.push({ id: 't1', title: 'a', projectId: '', estimateMin: 0, notes: '', done: false, doneAt: 0, createdAt: 0, order: 0 });
    store.save(file, d);
    assert.equal(store.load(file).tasks[0].title, 'a');

    fs.writeFileSync(file, '{ broken');
    assert.equal(store.load(file).tasks.length, 0);
    assert.ok(fs.readdirSync(dir).some((f) => f.startsWith('komado.broken-')));

    fs.writeFileSync(file, JSON.stringify({ tasks: [{ id: 'old', title: '古い' }] }));
    assert.equal(store.load(file).tasks[0].title, '古い');
    const bak = path.join(dir, 'komado.v0.bak.json');
    assert.ok(fs.existsSync(bak));
    fs.writeFileSync(file, JSON.stringify({ tasks: [{ id: 'old2', title: '別' }] }));
    store.load(file);
    assert.match(fs.readFileSync(bak, 'utf8'), /古い/); // 上書きしない
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('設定の範囲と整数への丸め', () => {
  const s = M.migrateSettings({ focusMin: 0, longEvery: 2.6, miniSize: 1000, dimLevel: -1, soundVolume: NaN });
  assert.equal(s.focusMin, 1);
  assert.equal(s.longEvery, 3);
  assert.equal(s.miniSize, 300);
  assert.equal(s.dimLevel, 0.05);
  assert.equal(s.soundVolume, 0.4);
});
