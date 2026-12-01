'use strict';
// 集計・連続日数・目標・CSV・無料版の上限・ライセンス判定
const test = require('node:test');
const assert = require('node:assert/strict');
const C = require('../src/core');

const MIN = 60_000;
const at = (m, d, h, mi = 0) => new Date(2026, m - 1, d, h, mi).getTime();
// end から逆算して durationMs 分の記録
const sess = (end, min, extra = {}) => ({ id: `s${end}`, taskId: '', start: end - min * MIN, end, durationMs: min * MIN, mode: 'pomodoro', completed: true, ...extra });

const projects = [
  { id: 'p1', name: 'A社 サイト', color: '#e8664f', rate: 3000 },
  { id: 'p2', name: '勉強', color: '#3a8fd6', rate: 0 },
];
const tasks = [
  { id: 't1', title: 'トップページ', projectId: 'p1', estimateMin: 60 },
  { id: 't2', title: '英単語', projectId: 'p2', estimateMin: 0 },
];

test('日・週・月の範囲（週は月曜はじまり）', () => {
  const wed = at(12, 2, 15);
  assert.deepEqual(C.rangeFor('day', wed), { from: at(12, 2, 0), to: at(12, 3, 0) });
  assert.deepEqual(C.rangeFor('week', wed), { from: at(11, 30, 0), to: at(12, 7, 0) });
  assert.deepEqual(C.rangeFor('month', wed), { from: at(12, 1, 0), to: new Date(2027, 0, 1).getTime() });
});

test('週の集計: 棒グラフ・プロジェクト別（時給×時間）・タスク別', () => {
  const now = at(12, 3, 20);
  const sessions = [
    sess(at(12, 1, 10), 25, { taskId: 't1', projectId: 'p1' }),
    sess(at(12, 1, 11), 25, { taskId: 't1', projectId: 'p1' }),
    sess(at(12, 2, 21), 50, { taskId: 't2', projectId: 'p2' }),
    sess(at(12, 3, 9), 30),
    sess(at(11, 20, 9), 30, { taskId: 't1', projectId: 'p1' }), // 範囲外
  ];
  const st = C.buildStats({ sessions, tasks, projects, view: 'week', anchor: now, now, pro: true, goalMin: 60 });
  assert.equal(st.total, 130 * MIN);
  assert.equal(st.bars.length, 7);
  assert.deepEqual(st.bars.map((b) => b.label), ['月', '火', '水', '木', '金', '土', '日']);
  assert.equal(st.bars[1].ms, 50 * MIN); // 12/1 は火曜
  assert.equal(st.bars[2].ms, 50 * MIN);
  assert.equal(st.bars[3].ms, 30 * MIN);
  const a = st.projects.find((p) => p.id === 'p1');
  assert.equal(a.ms, 50 * MIN);
  assert.equal(a.amount, 2500); // 50 分 × 3000 円/時
  assert.equal(st.projects.find((p) => p.id === '').name, 'プロジェクトなし');
  assert.equal(st.tasks[0].title, 'トップページ');
  assert.equal(st.sessionCount, 4);
});

test('日の集計: 時間ごと。日付をまたぐ記録は日ごとに分ける', () => {
  const now = at(12, 2, 12);
  const sessions = [sess(at(12, 2, 0, 30), 60)]; // 12/1 23:30〜12/2 0:30
  const d2 = C.buildStats({ sessions, view: 'day', anchor: now, now, pro: true });
  assert.equal(d2.total, 30 * MIN);
  assert.equal(d2.bars[0].ms, 30 * MIN);
  const d1 = C.buildStats({ sessions, view: 'day', anchor: at(12, 1, 12), now, pro: true });
  assert.equal(d1.bars[23].ms, 30 * MIN);
});

test('無料版は直近 7 日だけ集計し、それより前は locked', () => {
  const now = at(12, 20, 12);
  const sessions = [sess(at(12, 1, 10), 60), sess(at(12, 14, 10), 60), sess(at(12, 15, 10), 60)];
  const free = C.buildStats({ sessions, view: 'month', anchor: now, now, pro: false });
  assert.equal(free.total, 120 * MIN); // 今日（12/20）を含む 7 日 = 12/14〜20。12/1 は入らない
  assert.equal(free.locked, true);
  assert.equal(free.lockedFrom, at(12, 14, 0));
  assert.ok(free.bars[0].locked);
  assert.ok(!free.bars[19].locked);
  const pro = C.buildStats({ sessions, view: 'month', anchor: now, now, pro: true });
  assert.equal(pro.total, 180 * MIN);
  assert.equal(pro.locked, false);
});

test('ヒートマップ: 曜日×時間帯（月曜はじまり）、1 時間をまたぐ記録は分ける', () => {
  const sessions = [sess(at(12, 1, 10, 15), 30)]; // 火曜 9:45〜10:15
  const h = C.heatmap(sessions);
  assert.equal(h[1][9], 15);
  assert.equal(h[1][10], 15);
  assert.equal(h.flat().reduce((a, b) => a + b, 0), 30);
});

test('連続日数: 今日まだでも昨日まで続いていれば途切れない。最長も数える', () => {
  const now = at(12, 10, 8);
  const sessions = [
    sess(at(12, 1, 10), 30), sess(at(12, 2, 10), 30), sess(at(12, 3, 10), 30), sess(at(12, 4, 10), 30), // 4 日
    sess(at(12, 7, 10), 30), sess(at(12, 8, 10), 30), sess(at(12, 9, 10), 30), // 3 日（昨日まで）
  ];
  const s = C.streaks(sessions, now);
  assert.equal(s.current, 3);
  assert.equal(s.best, 4);
  assert.equal(s.today, false);
  const s2 = C.streaks([...sessions, sess(at(12, 10, 8), 5)], now);
  assert.equal(s2.current, 4);
  assert.equal(s2.today, true);
  assert.equal(C.streaks([sess(at(12, 8, 10), 30)], now).current, 0); // おととい止まり
  assert.equal(C.streaks([sess(at(12, 10, 7), 0.5)], now).current, 0); // 1 分未満は数えない
});

test('目標: 今日の達成率と直近 7 日の達成日数', () => {
  const now = at(12, 10, 20);
  const sessions = [sess(at(12, 10, 10), 90), sess(at(12, 9, 10), 120), sess(at(12, 8, 10), 30)];
  const g = C.goalProgress(sessions, now, 120);
  assert.equal(g.rate, 75);
  assert.equal(g.achieved, false);
  assert.equal(g.achievedDays, 1);
  assert.equal(C.goalProgress(sessions, now, 0).rate, 0);
});

test('請求用 CSV: プロジェクト別の合計時間 × 時給、合計行、BOM と CRLF', () => {
  const from = at(12, 1, 0), to = at(12, 8, 0);
  const sessions = [
    sess(at(12, 1, 10), 90, { taskId: 't1', projectId: 'p1' }),
    sess(at(12, 2, 10), 30, { taskId: 't1', projectId: 'p1' }),
    sess(at(12, 3, 10), 45, { taskId: 't2', projectId: 'p2' }),
    sess(at(12, 20, 10), 45, { taskId: 't2', projectId: 'p2' }), // 範囲外
  ];
  const csv = C.billingCsv({ sessions, tasks, projects, from, to });
  assert.ok(csv.startsWith('﻿'));
  const lines = csv.slice(1).trimEnd().split('\r\n');
  assert.equal(lines[0], '期間,2026-12-01〜2026-12-07');
  assert.equal(lines[2], 'プロジェクト,時間(h),時間(時:分),時給(円),金額(円)');
  assert.ok(lines.includes('A社 サイト,2.00,2:00,3000,6000'));
  assert.ok(lines.includes('勉強,0.75,0:45,0,0'));
  assert.equal(lines.at(-1), '合計,2.75,2:45,,6000');
});

test('全記録の CSV と、セルのエスケープ（カンマ・引用符・式の先頭文字）', () => {
  const sessions = [sess(at(12, 1, 10), 25, { taskId: 't1', projectId: 'p1' })];
  const csv = C.sessionsCsv({ sessions, tasks: [{ id: 't1', title: '見積, "第2版"', projectId: 'p1' }], projects, from: at(12, 1, 0), to: at(12, 2, 0) });
  const lines = csv.slice(1).trimEnd().split('\r\n');
  assert.equal(lines[1], '2026-12-01,09:35,10:00,25,"見積, ""第2版""",A社 サイト,ポモドーロ,はい');
  assert.equal(C.csvCell('=1+1'), "'=1+1");
  assert.equal(C.csvCell('-5'), '-5');
  assert.equal(C.csvCell('a\nb'), '"a\nb"');
});

test('無料版のプロジェクトは 3 つまで（アーカイブしたものは数えない）', () => {
  const ps = [{ id: 1 }, { id: 2 }];
  assert.equal(C.canAddProject(ps, false), true);
  assert.equal(C.canAddProject([...ps, { id: 3 }], false), false);
  assert.equal(C.canAddProject([...ps, { id: 3, archived: true }], false), true);
  assert.equal(C.canAddProject([...ps, { id: 3 }, { id: 4 }], true), true);
});

test('タスクの実績とストレッチの提案', () => {
  const m = C.taskActuals([sess(at(12, 1, 10), 25, { taskId: 't1' }), sess(at(12, 1, 11), 10, { taskId: 't1' }), sess(at(12, 1, 12), 5)]);
  assert.equal(m.get('t1'), 35 * MIN);
  assert.equal(m.size, 1);
  assert.ok(C.stretchFor(0).title);
  assert.equal(C.stretchFor(C.STRETCHES.length).title, C.stretchFor(0).title);
  assert.equal(C.stretchFor(-1).title, C.STRETCHES.at(-1).title);
});

test('表示用の時間', () => {
  assert.equal(C.fmtDuration(0), '0分');
  assert.equal(C.fmtDuration(25 * MIN), '25分');
  assert.equal(C.fmtDuration(120 * MIN), '2時間');
  assert.equal(C.fmtDuration(135 * MIN), '2時間15分');
});

test('ライセンスの判定（Gumroad の応答）', () => {
  assert.equal(C.evaluateLicenseResponse({ success: true, uses: 1, purchase: { email: 'a@example.com' } }).valid, true);
  assert.equal(C.evaluateLicenseResponse({ success: false, message: 'That license does not exist for the provided product.' }).valid, false);
  assert.equal(C.evaluateLicenseResponse({ success: true, purchase: { refunded: true } }).valid, false);
  assert.equal(C.evaluateLicenseResponse({ success: true, uses: 6, purchase: {} }, { maxUses: 5 }).valid, false);
  const now = Date.now();
  assert.equal(C.isProActive({ key: 'k', status: 'active', lastOkAt: now - 29 * C.DAY_MS }, now), true);
  assert.equal(C.isProActive({ key: 'k', status: 'active', lastOkAt: now - 31 * C.DAY_MS }, now), false);
  assert.equal(C.isProActive({ key: '', status: 'active', lastOkAt: now }, now), false);
  assert.equal(C.needsRecheck({ status: 'active', lastCheckAt: now - 4 * C.DAY_MS }, now), true);
});
