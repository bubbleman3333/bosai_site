import { describe, expect, it } from 'vitest';
import { EMPTY_SW, addTime, defaultTimerName, elapsed, endsAt, lap, lapRows, pause, recordsCsv, remaining, start, timerStatus, toggle, type Timer } from '../src/core/clockwork.ts';
import { HOUR, MIN, SEC, formatClock, formatJa, formatShort, fromHms, nextTimeOfDay, parseDuration, splitHms } from '../src/core/duration.ts';
import { PRESETS, cues, intervalAt, sanitizePlan, segments, totalDuration } from '../src/core/interval.ts';
import { presCues, presPhase } from '../src/core/present.ts';
import { expand, notesLength, SOUNDS } from '../src/core/sounds.ts';

describe('parseDuration（時間の解析）', () => {
  it.each([
    ['3m', 3 * MIN],
    ['3min', 3 * MIN],
    ['90s', 90 * SEC],
    ['1h30m', 90 * MIN],
    ['1h', HOUR],
    ['1.5h', 90 * MIN],
    ['1m30s', 90 * SEC],
    ['3分', 3 * MIN],
    ['1時間30分', 90 * MIN],
    ['30秒', 30 * SEC],
    ['２分３０秒', 150 * SEC],
    ['3', 3 * MIN],
    ['1:30', 90 * SEC],
    ['1:02:03', HOUR + 2 * MIN + 3 * SEC],
    ['１：３０', 90 * SEC],
    [' 5 m ', 5 * MIN],
    ['99h59m59s', 99 * HOUR + 59 * MIN + 59 * SEC],
  ])('%s', (s, ms) => expect(parseDuration(s)).toBe(ms));

  it.each(['', '0', '0m', 'abc', '3x', 'm3', '1:60', '1:2:3:4', '-3m', '100h', '3m!', null, undefined])('読めない・範囲外: %s', (s) => expect(parseDuration(s as string)).toBeNull());
});

describe('表示', () => {
  it('formatShort', () => {
    expect(formatShort(3 * MIN)).toBe('3m');
    expect(formatShort(90 * MIN)).toBe('1h30m');
    expect(formatShort(90 * SEC)).toBe('1m30s');
    expect(formatShort(HOUR + 5 * SEC)).toBe('1h5s');
    expect(parseDuration(formatShort(HOUR + 2 * MIN + 3 * SEC))).toBe(HOUR + 2 * MIN + 3 * SEC);
  });
  it('formatJa・既定の名前', () => {
    expect(formatJa(90 * MIN)).toBe('1時間30分');
    expect(formatJa(90 * SEC)).toBe('1分30秒');
    expect(defaultTimerName(3 * MIN)).toBe('3分タイマー');
    expect(defaultTimerName(90 * MIN)).toBe('1時間30分タイマー');
  });
  it('formatClock: 残り時間は切り上げ、経過は切り捨て', () => {
    expect(formatClock(3 * MIN, { mode: 'ceil' })).toBe('03:00');
    expect(formatClock(3 * MIN - 1, { mode: 'ceil' })).toBe('03:00');
    expect(formatClock(2100, { mode: 'ceil' })).toBe('00:03');
    expect(formatClock(0, { mode: 'ceil' })).toBe('00:00');
    expect(formatClock(-1500, { mode: 'ceil' })).toBe('-00:02');
    expect(formatClock(12345, { hundredths: true })).toBe('00:12.34');
    expect(formatClock(HOUR + 2 * MIN + 3 * SEC)).toBe('1:02:03');
    expect(formatClock(5 * SEC, { forceHours: true })).toBe('0:00:05');
  });
  it('splitHms・fromHms', () => {
    expect(splitHms(HOUR + 2 * MIN + 3 * SEC)).toEqual({ h: 1, m: 2, s: 3 });
    expect(fromHms(0, 3, 0)).toBe(3 * MIN);
    expect(fromHms(0, 0, 0)).toBeNull();
    expect(fromHms(200, 0, 0)).toBe(99 * HOUR + 59 * MIN + 59 * SEC);
  });
  it('nextTimeOfDay: 過ぎていれば翌日', () => {
    const now = new Date(2026, 11, 1, 14, 0, 0).getTime();
    expect(nextTimeOfDay('15:00', now)).toBe(new Date(2026, 11, 1, 15, 0, 0).getTime());
    expect(nextTimeOfDay('13:30', now)).toBe(new Date(2026, 11, 2, 13, 30, 0).getTime());
    expect(nextTimeOfDay('１５時', now)).toBe(new Date(2026, 11, 1, 15, 0, 0).getTime());
    expect(nextTimeOfDay('25:00', now)).toBeNull();
    expect(nextTimeOfDay('abc', now)).toBeNull();
  });
});

describe('タイマー（開始時刻との差で数える）', () => {
  const t0 = 1_800_000_000_000;
  const timer = (dur: number): Timer => ({ id: 'a', name: 'x', dur, run: { acc: 0, at: null }, sound: 'beep' });

  it('経過は開始時刻との差。途中で何回描画されなくても（タブが裏）ずれない', () => {
    let t = timer(3 * MIN);
    t = { ...t, run: start(t.run, t0) };
    expect(timerStatus(t, t0)).toBe('running');
    // 1 秒ごとに足す方式なら、間引かれた分だけ遅れる。差の方式は「いま」だけで決まる
    expect(remaining(t, t0 + 61_234)).toBe(3 * MIN - 61_234);
    expect(remaining(t, t0 + 3 * MIN)).toBe(0);
    expect(timerStatus(t, t0 + 3 * MIN)).toBe('done');
    expect(endsAt(t)).toBe(t0 + 3 * MIN);
  });

  it('一時停止と再開をくり返しても合計は正確', () => {
    let r = start({ acc: 0, at: null }, t0);
    let now = t0;
    for (let i = 0; i < 100; i++) {
      now += 1003; // 動いた時間
      r = pause(r, now);
      now += 777; // 止まっていた時間（数えない）
      r = start(r, now);
    }
    expect(elapsed(r, now)).toBe(100 * 1003);
    expect(toggle(r, now).at).toBeNull();
  });

  it('時計が戻っても経過はマイナスにならない', () => {
    const r = start({ acc: 5000, at: null }, t0);
    expect(elapsed(r, t0 - 10_000)).toBe(5000);
  });

  it('時間を足す（+1分）・終わったあとに足すと続きを数える', () => {
    let t = timer(MIN);
    t = { ...t, run: start(t.run, t0) };
    expect(remaining(addTime(t, MIN, t0 + 30 * SEC), t0 + 30 * SEC)).toBe(90 * SEC);
    const over = addTime(t, MIN, t0 + 90 * SEC);
    expect(timerStatus(over, t0 + 90 * SEC)).toBe('running');
    expect(remaining(addTime(t, -10 * MIN, t0 + 30 * SEC), t0 + 30 * SEC)).toBeGreaterThan(0);
  });
});

describe('ストップウォッチ', () => {
  it('ラップ・スプリットと最速・最遅', () => {
    let sw = { ...EMPTY_SW, run: start(EMPTY_SW.run, 0) };
    for (const t of [10_000, 25_000, 33_000]) sw = lap(sw, t);
    expect(sw.laps).toEqual([10_000, 25_000, 33_000]);
    const rows = lapRows(sw.laps);
    expect(rows.map((r) => r.lap)).toEqual([10_000, 15_000, 8_000]);
    expect(rows.map((r) => r.split)).toEqual([10_000, 25_000, 33_000]);
    expect(rows.find((r) => r.best)?.n).toBe(3);
    expect(rows.find((r) => r.worst)?.n).toBe(2);
    // 止まっているときと、同じ時刻の二度押しはラップにならない
    expect(lap(sw, 33_000).laps.length).toBe(3);
    expect(lap({ ...sw, run: pause(sw.run, 40_000) }, 50_000).laps.length).toBe(3);
  });

  it('CSV（名前のカンマ・引用符、ゴールの区間）', () => {
    const csv = recordsCsv([{ id: '1', name: '走る,"朝"', at: 0, total: 40_000, laps: [10_000, 25_000] }], () => '2026-12-01 09:00');
    const lines = csv.trim().split('\r\n');
    expect(lines[0]).toBe('記録,日時,周,ラップ（秒）,スプリット（秒）');
    expect(lines[1]).toBe('"走る,""朝""",2026-12-01 09:00,1,10.00,10.00');
    expect(lines[3]).toBe('"走る,""朝""",2026-12-01 09:00,3,15.00,40.00');
    expect(lines.length).toBe(4);
  });
});

describe('インターバル', () => {
  it('タバタ式: 準備 10 秒＋20 秒×8（最後の休憩なし）＝ 4 分', () => {
    const segs = segments(PRESETS.tabata.plan);
    expect(segs.map((s) => s.kind).join(',')).toBe(['prep', ...Array.from({ length: 8 }, (_, i) => (i < 7 ? 'work,rest' : 'work'))].join(','));
    expect(totalDuration(PRESETS.tabata.plan)).toBe(10 * SEC + 8 * 20 * SEC + 7 * 10 * SEC);
  });

  it('経過から区間を求める（境目は次の区間）', () => {
    const segs = segments(PRESETS.tabata.plan);
    expect(intervalAt(segs, 0).seg?.kind).toBe('prep');
    expect(intervalAt(segs, 9_999).segRemaining).toBe(1);
    const w = intervalAt(segs, 10_000);
    expect(w.seg).toMatchObject({ kind: 'work', round: 1 });
    expect(w.segRemaining).toBe(20_000);
    expect(intervalAt(segs, 30_000).seg).toMatchObject({ kind: 'rest', round: 1 });
    expect(intervalAt(segs, 40_000).seg).toMatchObject({ kind: 'work', round: 2 });
    const end = intervalAt(segs, totalDuration(PRESETS.tabata.plan));
    expect(end.done).toBe(true);
    expect(end.totalRemaining).toBe(0);
  });

  it('ポモドーロ: 4 回目のあとに長い休憩', () => {
    const segs = segments(PRESETS.pomodoro.plan);
    expect(segs.map((s) => s.kind)).toEqual(['work', 'rest', 'work', 'rest', 'work', 'rest', 'work', 'long']);
    expect(segs[7].dur).toBe(15 * MIN);
    const p = { ...PRESETS.pomodoro.plan, rounds: 8 };
    expect(segments(p).filter((s) => s.kind === 'long').length).toBe(2);
  });

  it('合図: 運動の前に 3・2・1、切り替わり、最後に終了', () => {
    const c = cues(segments(PRESETS.tabata.plan));
    expect(c.filter((x) => x.at < 10_000).map((x) => [x.kind, x.at])).toEqual([
      ['pip', 7_000],
      ['pip', 8_000],
      ['pip', 9_000],
    ]);
    expect(c.find((x) => x.at === 10_000)?.kind).toBe('work');
    expect(c.find((x) => x.at === 30_000)?.kind).toBe('rest');
    expect(c[c.length - 1]).toMatchObject({ kind: 'finish', at: 240_000 });
    expect(cues(segments(PRESETS.tabata.plan), false).some((x) => x.kind === 'pip')).toBe(false);
  });

  it('壊れた値を直す', () => {
    expect(sanitizePlan({ work: -5, rounds: 1000, rest: 'x' })).toMatchObject({ work: SEC, rounds: 99, rest: 10 * SEC });
  });
});

describe('プレゼン', () => {
  it('残り時間で色が変わる', () => {
    expect(presPhase(5 * MIN, 3 * MIN, MIN)).toBe('normal');
    expect(presPhase(3 * MIN, 3 * MIN, MIN)).toBe('yellow');
    expect(presPhase(30 * SEC, 3 * MIN, MIN)).toBe('red');
    expect(presPhase(0, 3 * MIN, MIN)).toBe('over');
    expect(presPhase(-5 * SEC, 0, 0)).toBe('over');
    expect(presPhase(10 * SEC, 0, 0)).toBe('normal');
  });
  it('ベル: 予鈴・残り 1 分・終了', () => {
    expect(presCues(10 * MIN, 3 * MIN, { yellowBell: true, oneMin: true, endBell: true })).toEqual([
      { at: 7 * MIN, kind: 'yellow' },
      { at: 9 * MIN, kind: 'oneMin' },
      { at: 10 * MIN, kind: 'end' },
    ]);
    expect(presCues(10 * MIN, MIN, { yellowBell: true, oneMin: true, endBell: false }).map((c) => c.kind)).toEqual(['yellow']);
    expect(presCues(30 * SEC, 0, { yellowBell: true, oneMin: true, endBell: true }).map((c) => c.kind)).toEqual(['end']);
  });
});

describe('音', () => {
  it('指定の秒数ぶんくり返す', () => {
    expect(expand('beep', 0)).toEqual(SOUNDS.beep.notes);
    const long = expand('beep', 15);
    expect(notesLength(long)).toBeLessThanOrEqual(15);
    expect(notesLength(long)).toBeGreaterThan(12);
  });
});
