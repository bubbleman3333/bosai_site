/**
 * タイマー・ストップウォッチの進み方。
 * 経過時間は「動き出した時刻との差」で毎回計算する（1 秒ごとに足していく方式ではない）。
 * そのため、タブが裏に回ってブラウザがタイマーを間引いても、ずれが積み重ならない。
 * 状態は数値だけなので localStorage に保存でき、再読み込みしても続きから動く。
 */
import { formatShort } from './duration.ts';

/** 時を刻むもの。acc = 一時停止までにたまった経過、at = 動き出したエポック ms（止まっていれば null） */
export type Run = { acc: number; at: number | null };

export const STOPPED: Run = { acc: 0, at: null };

export function elapsed(r: Run, now: number): number {
  return r.acc + (r.at === null ? 0 : Math.max(0, now - r.at));
}
export const isRunning = (r: Run) => r.at !== null;
export const isFresh = (r: Run) => r.at === null && r.acc === 0;
export function start(r: Run, now: number): Run {
  return r.at === null ? { acc: r.acc, at: now } : r;
}
export function pause(r: Run, now: number): Run {
  return r.at === null ? r : { acc: elapsed(r, now), at: null };
}
export const toggle = (r: Run, now: number): Run => (r.at === null ? start(r, now) : pause(r, now));

// ---- タイマー ----

export type SoundId = 'beep' | 'bell' | 'alarm' | 'soft' | 'chime' | 'pip';

export type Timer = {
  id: string;
  name: string;
  /** 長さ（ms） */
  dur: number;
  run: Run;
  sound: SoundId;
};

export type TimerStatus = 'idle' | 'running' | 'paused' | 'done';

export const remaining = (t: Pick<Timer, 'dur' | 'run'>, now: number) => t.dur - elapsed(t.run, now);

export function timerStatus(t: Pick<Timer, 'dur' | 'run'>, now: number): TimerStatus {
  if (isFresh(t.run)) return 'idle';
  if (remaining(t, now) <= 0) return 'done';
  return isRunning(t.run) ? 'running' : 'paused';
}

/** 終わるエポック ms（動いているときだけ） */
export function endsAt(t: Pick<Timer, 'dur' | 'run'>): number | null {
  return t.run.at === null ? null : t.run.at + (t.dur - t.run.acc);
}

/** 時間を足す・引く（残りが 0 以下にはしない。終わったあとに足すと続きを数える） */
export function addTime(t: Timer, delta: number, now: number): Timer {
  const used = elapsed(t.run, now);
  const dur = Math.max(used + 1000, t.dur + delta, 1000);
  return { ...t, dur: Math.min(dur, 100 * 3600 * 1000) };
}

/** 進み具合（0〜1） */
export const progress = (t: Pick<Timer, 'dur' | 'run'>, now: number) => Math.min(1, Math.max(0, elapsed(t.run, now) / t.dur));

export const defaultTimerName = (dur: number) => `${formatShort(dur).replace('h', '時間').replace('m', '分').replace('s', '秒')}タイマー`;

// ---- ストップウォッチ ----

export type Stopwatch = { run: Run; laps: number[] };
export const EMPTY_SW: Stopwatch = { run: STOPPED, laps: [] };

export type LapRow = { n: number; lap: number; split: number; best: boolean; worst: boolean };

/** ラップ（区間）とスプリット（通算）の表。laps は押した時点の通算 ms。最速・最遅に印（2 周以上のとき） */
export function lapRows(laps: number[]): LapRow[] {
  const rows = laps.map((split, i) => ({ n: i + 1, lap: split - (i ? laps[i - 1] : 0), split, best: false, worst: false }));
  if (rows.length >= 2) {
    const ls = rows.map((r) => r.lap);
    const min = Math.min(...ls);
    const max = Math.max(...ls);
    if (min !== max) {
      rows[ls.indexOf(min)].best = true;
      rows[ls.indexOf(max)].worst = true;
    }
  }
  return rows;
}

export function lap(sw: Stopwatch, now: number): Stopwatch {
  if (!isRunning(sw.run)) return sw;
  const t = elapsed(sw.run, now);
  if (sw.laps.length && sw.laps[sw.laps.length - 1] === t) return sw;
  return { ...sw, laps: [...sw.laps, t].slice(-999) };
}

export type SwRecord = { id: string; name: string; at: number; total: number; laps: number[] };

const csvCell = (s: string) => (/[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
const secs = (ms: number) => (ms / 1000).toFixed(2);

/** 記録を CSV に（Excel で文字化けしないよう BOM は呼び出し側で付ける） */
export function recordsCsv(records: SwRecord[], fmtDate: (t: number) => string): string {
  const lines = ['記録,日時,周,ラップ（秒）,スプリット（秒）'];
  for (const r of records) {
    const rows = lapRows(r.laps.length ? r.laps : [r.total]);
    // 最後のラップのあとに止めた分は「ゴール」として足す
    if (r.laps.length && r.total > r.laps[r.laps.length - 1]) rows.push({ n: rows.length + 1, lap: r.total - r.laps[r.laps.length - 1], split: r.total, best: false, worst: false });
    for (const row of rows) lines.push([csvCell(r.name), csvCell(fmtDate(r.at)), String(row.n), secs(row.lap), secs(row.split)].join(','));
  }
  return lines.join('\r\n') + '\r\n';
}
