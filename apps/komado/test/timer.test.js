'use strict';
// タイマーの状態遷移（時刻を引数で渡すので、実際には待たずに確かめられる）
const test = require('node:test');
const assert = require('node:assert/strict');
const T = require('../src/timer');

const MIN = 60_000;
const S = { ...T.DEFAULT_TIMER_SETTINGS };
const t0 = new Date(2026, 11, 1, 9, 0).getTime();

test('開始→一時停止→再開で、止めていた時間は数えない', () => {
  let t = T.start(T.idleTimer(), { taskId: 'a' }, S, t0);
  assert.equal(t.status, 'running');
  assert.equal(t.durationMs, 25 * MIN);
  t = T.pause(t, t0 + 10 * MIN);
  assert.equal(T.elapsed(t, t0 + 60 * MIN), 10 * MIN);
  t = T.resume(t, t0 + 60 * MIN);
  assert.equal(T.remaining(t, t0 + 65 * MIN), 10 * MIN);
  assert.equal(T.view(t, t0 + 65 * MIN).clock, '10:00');
});

test('toggle: 待機→開始→一時停止→再開', () => {
  let t = T.idleTimer();
  t = T.toggle(t, S, t0); assert.equal(t.status, 'running');
  t = T.toggle(t, S, t0 + MIN); assert.equal(t.status, 'paused');
  t = T.toggle(t, S, t0 + 2 * MIN); assert.equal(t.status, 'running');
  assert.equal(T.elapsed(t, t0 + 3 * MIN), 2 * MIN);
});

test('ポモドーロ: 25 分で集中を記録し、休憩が自動で始まる。4 回目は長い休憩', () => {
  let t = T.start(T.idleTimer(), { taskId: 'a' }, S, t0);
  let now = t0;
  const sessions = [];
  const breaks = [];
  for (let i = 0; i < 4; i++) {
    now += 25 * MIN;
    const r = T.tick(t, S, now);
    t = r.timer;
    for (const e of r.events) {
      if (e.type === 'session') sessions.push(e.session);
      if (e.type === 'break-start') breaks.push(e.phase);
    }
    assert.equal(t.status, 'running');
    now += (t.phase === 'long' ? 15 : 5) * MIN;
    const r2 = T.tick(t, S, now);
    t = r2.timer;
    assert.ok(r2.events.some((e) => e.type === 'break-done'));
    assert.equal(t.phase, 'focus');
    assert.equal(t.status, 'idle'); // 休憩の後は自動では始めない（既定）
    t = T.toggle(t, S, now);
  }
  assert.deepEqual(breaks, ['short', 'short', 'short', 'long']);
  assert.equal(sessions.length, 4);
  assert.ok(sessions.every((s) => s.completed && s.durationMs === 25 * MIN && s.taskId === 'a'));
  assert.equal(sessions[0].start, t0);
  assert.equal(sessions[0].end, t0 + 25 * MIN);
  assert.equal(t.cycle, 0);
});

test('何時間も飛んでも（スリープ明け）、終わった時刻を基準に順に進む', () => {
  const s = { ...S, autoStartFocus: true };
  const t = T.start(T.idleTimer(), {}, s, t0);
  // 25 + 5 + 25 + 5 + 10 分後
  const r = T.tick(t, s, t0 + 70 * MIN);
  const sessions = r.events.filter((e) => e.type === 'session');
  assert.equal(sessions.length, 2);
  assert.equal(sessions[1].session.end, t0 + 55 * MIN);
  assert.equal(r.timer.phase, 'focus');
  assert.equal(T.elapsed(r.timer, t0 + 70 * MIN), 10 * MIN);
});

test('休憩を自動で始めない設定では、休憩の準備で止まる', () => {
  const s = { ...S, autoStartBreak: false };
  const r = T.tick(T.start(T.idleTimer(), {}, s, t0), s, t0 + 26 * MIN);
  assert.equal(r.timer.phase, 'short');
  assert.equal(r.timer.status, 'idle');
  const started = T.toggle(r.timer, s, t0 + 30 * MIN);
  assert.equal(started.status, 'running');
  assert.equal(T.remaining(started, t0 + 31 * MIN), 4 * MIN);
});

test('止める: 1 分以上なら途中までを記録、1 分未満は記録しない', () => {
  const t = T.start(T.idleTimer(), { taskId: 'x' }, S, t0);
  const a = T.stop(t, S, t0 + 30_000);
  assert.equal(a.events.length, 0);
  assert.equal(a.timer.status, 'idle');
  const b = T.stop(t, S, t0 + 12 * MIN);
  assert.equal(b.events.length, 1);
  assert.equal(b.events[0].session.durationMs, 12 * MIN);
  assert.equal(b.events[0].session.completed, false);
});

test('次へ（skip）: 集中を早めに終えて休憩へ。休憩は飛ばせる', () => {
  let r = T.skip(T.start(T.idleTimer(), {}, S, t0), S, t0 + 20 * MIN);
  assert.equal(r.events[0].session.durationMs, 20 * MIN);
  assert.equal(r.timer.phase, 'short');
  assert.equal(r.timer.cycle, 0); // 途中で終えた集中は回数に数えない
  r = T.skip(r.timer, S, t0 + 21 * MIN);
  assert.equal(r.timer.phase, 'focus');
  assert.ok(r.events.some((e) => e.type === 'break-done' && e.skipped));
});

test('自由な時間: 指定した分で終わり、休憩には入らない', () => {
  const t = T.start(T.idleTimer(), { mode: 'free', customMin: 50 }, S, t0);
  assert.equal(t.durationMs, 50 * MIN);
  const r = T.tick(t, S, t0 + 50 * MIN);
  assert.equal(r.events.find((e) => e.type === 'session').session.durationMs, 50 * MIN);
  assert.equal(r.timer.status, 'idle');
  assert.equal(r.timer.phase, 'focus');
});

test('カウントアップ: 終わりがなく、止めたときに記録する', () => {
  const t = T.start(T.idleTimer(), { mode: 'stopwatch' }, S, t0);
  assert.equal(T.remaining(t, t0), null);
  assert.equal(T.tick(t, S, t0 + 5 * 3_600_000).events.length, 0);
  assert.equal(T.view(t, t0 + 75 * MIN + 30_500).clock, '1:15:30');
  const r = T.stop(t, S, t0 + 90 * MIN);
  assert.equal(r.events[0].session.durationMs, 90 * MIN);
  assert.equal(r.events[0].session.mode, 'stopwatch');
});

test('設定を変えると、止まっているタイマーの長さがそろう', () => {
  const t = T.refreshIdle(T.idleTimer(), { ...S, focusMin: 45 });
  assert.equal(t.durationMs, 45 * MIN);
  const running = T.start(T.idleTimer(), {}, S, t0);
  assert.equal(T.refreshIdle(running, { ...S, focusMin: 45 }).durationMs, 25 * MIN);
});

test('formatClock', () => {
  assert.equal(T.formatClock(0), '00:00');
  assert.equal(T.formatClock(59_001), '01:00');
  assert.equal(T.formatClock(25 * MIN), '25:00');
  assert.equal(T.formatClock(3_600_000 + 5_000), '1:00:05');
});
