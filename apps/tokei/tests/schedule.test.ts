import { describe, expect, it } from 'vitest';
import { start } from '../src/core/clockwork.ts';
import { MIN, SEC } from '../src/core/duration.ts';
import { finishedNow, plannedSounds } from '../src/core/schedule.ts';
import { DEFAULT_SETTINGS, DEFAULT_STATE, makeTimer, type AppState } from '../src/core/state.ts';

const T0 = Date.UTC(2026, 11, 1, 5, 0, 0); // 日本 14:00

describe('鳴らす音の予定（開始時刻から決まる）', () => {
  it('タイマーの終了時刻に、設定の長さの終了音', () => {
    const t = { ...makeTimer(3 * MIN, { now: T0 }), run: start({ acc: 0, at: null }, T0) };
    const s: AppState = { ...DEFAULT_STATE, timers: [t] };
    const p = plannedSounds(s, { ...DEFAULT_SETTINGS, alarmLen: 5 }, T0 + 10 * SEC);
    expect(p).toHaveLength(1);
    expect(p[0].at).toBe(T0 + 3 * MIN);
    expect(p[0].key).toBe(`t:${t.id}:${T0 + 3 * MIN}`);
    // 何度計算しても（描画が間引かれても）同じ予定
    expect(plannedSounds(s, DEFAULT_SETTINGS, T0 + 2 * MIN)[0].key).toBe(p[0].key);
    // 一時停止すると予定は消える
    expect(plannedSounds({ ...s, timers: [{ ...t, run: { acc: 10 * SEC, at: null } }] }, DEFAULT_SETTINGS, T0)).toHaveLength(0);
  });

  it('インターバル: 途中から再開しても、まだ来ていない合図だけ', () => {
    const s: AppState = { ...DEFAULT_STATE, iv: { ...DEFAULT_STATE.iv, run: { acc: 35 * SEC, at: T0 } } };
    const p = plannedSounds(s, DEFAULT_SETTINGS, T0);
    // 35 秒経過＝1 回目の休憩中。次は 40 秒（2 回目の運動）の 3・2・1 と切り替え
    expect(p[0].at).toBeGreaterThanOrEqual(T0);
    expect(p.find((x) => x.key.includes(':work:'))!.at).toBe(T0 + 5 * SEC);
    expect(p.filter((x) => x.key.includes(':pip:') && x.at < T0 + 5 * SEC).map((x) => x.at - T0)).toEqual([2000, 3000, 4000]);
    expect(p[p.length - 1].key).toContain(':finish:');
  });

  it('プレゼン: 予鈴・残り 1 分・終了', () => {
    const s: AppState = { ...DEFAULT_STATE, pres: { ...DEFAULT_STATE.pres, run: { acc: 0, at: T0 } } };
    expect(plannedSounds(s, DEFAULT_SETTINGS, T0).map((x) => [x.key.split(':')[2], x.at - T0])).toEqual([
      ['yellow', 7 * MIN],
      ['oneMin', 9 * MIN],
      ['end', 10 * MIN],
    ]);
  });

  it('時報: 次の区切りの 3 秒前から 3 回と、ちょうどに長い音', () => {
    const s: AppState = { ...DEFAULT_STATE, clock: { ...DEFAULT_STATE.clock, chime: 30 } };
    const now = T0 + 29 * MIN + 50 * SEC; // 14:29:50
    const p = plannedSounds(s, DEFAULT_SETTINGS, now, 'Asia/Tokyo');
    expect(p.map((x) => x.at - (T0 + 30 * MIN))).toEqual([-3000, -2000, -1000, 0]);
    expect(plannedSounds({ ...s, clock: { ...s.clock, chimeSound: false } }, DEFAULT_SETTINGS, now)).toHaveLength(0);
  });

  it('終わったものの一覧（通知・振動に使う）', () => {
    const t = { ...makeTimer(MIN, { name: 'お茶', now: T0 }), run: { acc: 0, at: T0 } };
    const s: AppState = { ...DEFAULT_STATE, timers: [t] };
    expect(finishedNow(s, T0 + 59 * SEC)).toEqual([]);
    expect(finishedNow(s, T0 + MIN)).toEqual([{ key: `t:${t.id}:${T0 + MIN}`, title: '時間です', body: 'お茶が終わりました' }]);
  });
});
