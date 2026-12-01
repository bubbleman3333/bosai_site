'use strict';
// タイマーの状態遷移（純粋な関数だけ。時刻は引数 now で受け取るので、テストで時間を早送りできる）。
//
// timer = {
//   status: 'idle' | 'running' | 'paused',
//   mode: 'pomodoro' | 'free' | 'stopwatch',  // ポモドーロ / 自由な時間（カウントダウン） / カウントアップ
//   phase: 'focus' | 'short' | 'long',        // 集中 / 短い休憩 / 長い休憩
//   durationMs: number | 0,                   // このフェーズの長さ（カウントアップは 0）
//   elapsedBefore: number,                    // 一時停止までに進んだ時間
//   runStartedAt: number,                     // 今の走行区間の開始時刻（running のときだけ意味がある）
//   startedAt: number,                        // このフェーズを最初に始めた時刻
//   cycle: number,                            // 長い休憩までに終えた集中の回数
//   taskId: string,
//   customMin: number,                        // 自由な時間の長さ（分）
// }

const MIN = 60_000;
const MIN_RECORD_MS = MIN; // 1 分未満の集中は記録しない

const DEFAULT_TIMER_SETTINGS = Object.freeze({
  focusMin: 25,
  shortMin: 5,
  longMin: 15,
  longEvery: 4,
  autoStartBreak: true,
  autoStartFocus: false,
});

function idleTimer(over = {}) {
  return { status: 'idle', mode: 'pomodoro', phase: 'focus', durationMs: 25 * MIN, elapsedBefore: 0, runStartedAt: 0, startedAt: 0, cycle: 0, taskId: '', customMin: 50, ...over };
}

function phaseDuration(mode, phase, settings, customMin) {
  const s = { ...DEFAULT_TIMER_SETTINGS, ...settings };
  if (phase === 'short') return s.shortMin * MIN;
  if (phase === 'long') return s.longMin * MIN;
  if (mode === 'stopwatch') return 0;
  if (mode === 'free') return Math.max(1, customMin || 25) * MIN;
  return s.focusMin * MIN;
}

function elapsed(t, now) {
  return t.elapsedBefore + (t.status === 'running' ? Math.max(0, now - t.runStartedAt) : 0);
}

/** 残り時間（カウントアップのときは null）。 */
function remaining(t, now) {
  if (!t.durationMs) return null;
  return Math.max(0, t.durationMs - elapsed(t, now));
}

function progress(t, now) {
  if (!t.durationMs) return 0;
  return Math.min(1, elapsed(t, now) / t.durationMs);
}

/** フェーズを最初から始める（mode, taskId, customMin を変えられる）。 */
function start(t, opts, settings, now) {
  const mode = opts.mode ?? t.mode;
  const phase = opts.phase ?? (mode === t.mode ? t.phase : 'focus');
  const customMin = opts.customMin ?? t.customMin;
  return {
    ...t, mode, phase, customMin,
    taskId: opts.taskId ?? t.taskId,
    status: 'running',
    durationMs: phaseDuration(mode, phase, settings, customMin),
    elapsedBefore: 0, runStartedAt: now, startedAt: now,
  };
}

function pause(t, now) {
  if (t.status !== 'running') return t;
  return { ...t, status: 'paused', elapsedBefore: elapsed(t, now), runStartedAt: 0 };
}

function resume(t, now) {
  if (t.status !== 'paused') return t;
  return { ...t, status: 'running', runStartedAt: now };
}

/** 小窓のクリックやショートカット: 止まっていれば始め、動いていれば一時停止、一時停止なら再開。 */
function toggle(t, settings, now) {
  if (t.status === 'running') return pause(t, now);
  if (t.status === 'paused') return resume(t, now);
  return start(t, {}, settings, now);
}

function makeSession(t, end, completed) {
  const ms = Math.round(elapsed(t, end));
  return { taskId: t.taskId || '', start: t.startedAt, end, durationMs: ms, mode: t.mode, completed };
}

/**
 * 止める。集中中で 1 分以上進んでいれば、その分を記録として返す。
 * 休憩中に止めたときは次の集中を待つ状態に戻す。
 */
function stop(t, settings, now) {
  const events = [];
  if (t.phase === 'focus' && t.status !== 'idle' && elapsed(t, now) >= MIN_RECORD_MS) {
    events.push({ type: 'session', session: makeSession(t, now, false) });
  }
  const timer = { ...t, status: 'idle', phase: 'focus', elapsedBefore: 0, runStartedAt: 0, startedAt: 0, durationMs: phaseDuration(t.mode, 'focus', settings, t.customMin) };
  return { timer, events };
}

/** 次のフェーズへ（集中を早めに終える／休憩を飛ばす）。 */
function skip(t, settings, now) {
  if (t.phase === 'focus') {
    if (t.mode !== 'pomodoro') return stop(t, settings, now);
    const events = [];
    if (t.status !== 'idle' && elapsed(t, now) >= MIN_RECORD_MS) events.push({ type: 'session', session: makeSession(t, now, false) });
    const next = afterFocus({ ...t, elapsedBefore: elapsed(t, now) }, settings, now, events, true);
    return { timer: next, events };
  }
  const events = [{ type: 'break-done', skipped: true }];
  return { timer: afterBreak(t, settings, now), events };
}

function afterFocus(t, settings, at, events, skipped = false) {
  const s = { ...DEFAULT_TIMER_SETTINGS, ...settings };
  const cycle = skipped ? t.cycle : t.cycle + 1;
  const long = cycle >= s.longEvery;
  const phase = long ? 'long' : 'short';
  const next = {
    ...t, phase, cycle: long ? 0 : cycle,
    durationMs: phaseDuration(t.mode, phase, s, t.customMin),
    elapsedBefore: 0,
    status: s.autoStartBreak ? 'running' : 'idle',
    runStartedAt: s.autoStartBreak ? at : 0,
    startedAt: s.autoStartBreak ? at : 0,
  };
  events.push({ type: 'break-start', phase, long, auto: s.autoStartBreak });
  return next;
}

function afterBreak(t, settings, at) {
  const s = { ...DEFAULT_TIMER_SETTINGS, ...settings };
  return {
    ...t, phase: 'focus',
    durationMs: phaseDuration(t.mode, 'focus', s, t.customMin),
    elapsedBefore: 0,
    status: s.autoStartFocus ? 'running' : 'idle',
    runStartedAt: s.autoStartFocus ? at : 0,
    startedAt: s.autoStartFocus ? at : 0,
  };
}

/**
 * 時間を進める。フェーズが終わっていれば次へ移り、出来事（events）を返す。
 * 何時間も飛んだとき（スリープ明けなど）も、終わった時刻を基準に順に処理する。
 */
function tick(t, settings, now) {
  const events = [];
  let cur = t;
  for (let guard = 0; guard < 50; guard++) {
    if (cur.status !== 'running' || !cur.durationMs) break;
    const left = cur.durationMs - elapsed(cur, now);
    if (left > 0) break;
    const endAt = now + left; // ちょうど終わった時刻
    if (cur.phase === 'focus') {
      events.push({ type: 'session', session: makeSession({ ...cur, status: 'paused', elapsedBefore: cur.durationMs }, endAt, true) });
      if (cur.mode === 'pomodoro') {
        events.push({ type: 'focus-done', mode: cur.mode });
        cur = afterFocus(cur, settings, endAt, events);
      } else {
        events.push({ type: 'focus-done', mode: cur.mode });
        cur = { ...cur, status: 'idle', elapsedBefore: 0, runStartedAt: 0, startedAt: 0 };
      }
    } else {
      events.push({ type: 'break-done', skipped: false });
      cur = afterBreak(cur, settings, endAt);
    }
  }
  return { timer: cur, events };
}

/** 設定が変わったとき、止まっているタイマーの長さをそろえる。 */
function refreshIdle(t, settings) {
  if (t.status !== 'idle') return t;
  return { ...t, durationMs: phaseDuration(t.mode, t.phase, settings, t.customMin) };
}

function formatClock(ms) {
  const total = Math.max(0, Math.ceil(ms / 1000));
  const h = Math.floor(total / 3600), m = Math.floor((total % 3600) / 60), s = total % 60;
  const pad = (n) => String(n).padStart(2, '0');
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}

/** 表示用（画面・小窓・トレイで共通）。 */
function view(t, now) {
  const el = elapsed(t, now);
  const rem = remaining(t, now);
  return {
    status: t.status, mode: t.mode, phase: t.phase, cycle: t.cycle, taskId: t.taskId,
    elapsedMs: el, remainingMs: rem, durationMs: t.durationMs, progress: progress(t, now),
    clock: rem == null ? formatClock(Math.floor(el / 1000) * 1000) : formatClock(rem),
  };
}

module.exports = {
  MIN, MIN_RECORD_MS, DEFAULT_TIMER_SETTINGS,
  idleTimer, phaseDuration, elapsed, remaining, progress, start, pause, resume, toggle, stop, skip, tick, refreshIdle, formatClock, view,
};
