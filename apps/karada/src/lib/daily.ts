/**
 * 水分の目安と睡眠時間の計算。純粋関数。
 */
import { isNum } from './body.ts';

/* ---------------- 水分 ---------------- */

/** 体重 1 kg あたりの 1 日の水分必要量（食事に含まれる水分も含む）。成人で 30〜40 mL/kg とされることが多く、ここでは 35 mL（要確認） */
export const ML_PER_KG = 35;
/** 厚生労働省「健康のため水を飲もう」推進運動: 1 日の水の出入り約 2.5 L のうち、飲み水でとる量は約 1.2 L */
export const MHLW_DRINK_ML = 1200;
export const MHLW_TOTAL_ML = 2500;
/** 汗をかく運動・暑い場所での作業 1 時間あたりの追加の目安（要確認。汗の量は人と環境で大きく違う） */
export const SWEAT_ML_PER_HOUR = 500;

export type WaterResult = { totalMl: number; drinkMl: number; extraMl: number; cups: number };

export function water(weightKg: number, sweatHours = 0, cupMl = 200): WaterResult | null {
  if (!isNum(weightKg) || weightKg <= 0) return null;
  const totalMl = weightKg * ML_PER_KG;
  const extraMl = Math.max(0, isNum(sweatHours) ? sweatHours : 0) * SWEAT_ML_PER_HOUR;
  // 飲み物でとる分は、厚労省の例（2.5 L 中 1.2 L）と同じ割合で按分する
  const drinkMl = totalMl * (MHLW_DRINK_ML / MHLW_TOTAL_ML) + extraMl;
  return { totalMl, drinkMl, extraMl, cups: Math.ceil(drinkMl / cupMl) };
}

/* ---------------- 睡眠 ---------------- */

/** 時刻（分、0〜1439）を "HH:MM" に */
export function hhmm(min: number): string {
  const m = ((Math.round(min) % 1440) + 1440) % 1440;
  return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
}

export function parseHhmm(s: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(s.trim());
  if (!m) return null;
  const h = +m[1];
  const mi = +m[2];
  if (h > 23 || mi > 59) return null;
  return h * 60 + mi;
}

export const CYCLE_MIN = 90;

export type SleepOption = { cycles: number; time: string; sleepMin: number };

/** 起きる時刻から、寝床に入る時刻を逆算する（90 分 × 周期数 + 寝つくまでの時間） */
export function bedtimes(wake: number, latencyMin = 15, cycles = [6, 5, 4]): SleepOption[] {
  return cycles.map((c) => ({ cycles: c, sleepMin: c * CYCLE_MIN, time: hhmm(wake - c * CYCLE_MIN - latencyMin) }));
}

/** 寝床に入る時刻から、起きる時刻の候補 */
export function wakeTimes(bed: number, latencyMin = 15, cycles = [4, 5, 6]): SleepOption[] {
  return cycles.map((c) => ({ cycles: c, sleepMin: c * CYCLE_MIN, time: hhmm(bed + latencyMin + c * CYCLE_MIN) }));
}

/** 寝た時刻と起きた時刻から睡眠時間（分）。日をまたいでもよい */
export function sleepDuration(bed: number, wake: number): number {
  return (((wake - bed) % 1440) + 1440) % 1440;
}

/**
 * 年代別の睡眠時間の目安（厚生労働省「健康づくりのための睡眠ガイド 2023」）。
 * 子どもの値はガイドが引用する米国睡眠医学会の推奨。高齢者は時間より「床上時間が 8 時間以上にならない」ことを目安にする。
 */
export const SLEEP_GUIDE: { label: string; text: string }[] = [
  { label: '1〜2 歳', text: '11〜14 時間（昼寝を含む）' },
  { label: '3〜5 歳', text: '10〜13 時間（昼寝を含む）' },
  { label: '小学生', text: '9〜12 時間' },
  { label: '中学・高校生', text: '8〜10 時間' },
  { label: '成人', text: '6 時間以上を目安に、必要な睡眠時間を確保する' },
  { label: '高齢者', text: '床で過ごす時間が 8 時間以上にならないようにする' },
];

export const durationText = (min: number) => `${Math.floor(min / 60)} 時間${min % 60 ? ` ${min % 60} 分` : ''}`;
