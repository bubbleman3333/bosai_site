/**
 * 残業代（割増賃金）の計算。1 時間あたりの単価 × 時間 × 割増率。
 * 端数は項目ごとに 1 円未満を四捨五入（50 銭未満切り捨て・50 銭以上切り上げ）。会社の規程で違うことがある。
 */
import { RATES } from './config.ts';
import { isLeapYear } from './time.ts';
import type { Bucket } from './work.ts';

export type WageType = 'monthly' | 'hourly' | 'daily';

/** 月平均所定労働時間 =（1 年の日数 − 年間休日）× 1 日の所定労働時間 ÷ 12 */
export function monthlyAvgHours(annualHolidays: number, dailyHours: number, leap = false): number {
  const days = (leap ? 366 : 365) - annualHolidays;
  if (!(days > 0) || !(dailyHours > 0)) return 0;
  return (days * dailyHours) / 12;
}

/** その年がうるう年か（単価の計算に使う年） */
export const leapOf = (year: number) => isLeapYear(year);

export type UnitInput = {
  type: WageType;
  /** 月給（基本給＋含める手当の合計） */
  salary: number;
  /** 除外する手当（家族・通勤・住宅など）の合計 */
  excluded: number;
  /** 月平均所定労働時間（直接入れるとき。0 なら年間休日から計算） */
  avgHours: number;
  annualHolidays: number;
  dailyHours: number;
  leap: boolean;
  hourly: number;
  daily: number;
};

export type UnitResult = { unit: number; avgHours: number; base: number; error: string };

/** 1 時間あたりの単価 */
export function unitPrice(p: UnitInput): UnitResult {
  if (p.type === 'hourly') return { unit: p.hourly, avgHours: 0, base: p.hourly, error: p.hourly > 0 ? '' : '時給を入れてください' };
  if (p.type === 'daily') {
    if (!(p.dailyHours > 0)) return { unit: 0, avgHours: 0, base: p.daily, error: '1 日の所定労働時間を入れてください' };
    return { unit: p.daily / p.dailyHours, avgHours: 0, base: p.daily, error: p.daily > 0 ? '' : '日給を入れてください' };
  }
  const base = Math.max(0, p.salary - p.excluded);
  const avg = p.avgHours > 0 ? p.avgHours : monthlyAvgHours(p.annualHolidays, p.dailyHours, p.leap);
  if (!(avg > 0)) return { unit: 0, avgHours: 0, base, error: '年間休日と 1 日の所定労働時間（または月平均所定労働時間）を入れてください' };
  if (p.excluded > p.salary) return { unit: 0, avgHours: avg, base: 0, error: '除外する手当が月給より多くなっています' };
  return { unit: base / avg, avgHours: avg, base, error: p.salary > 0 ? '' : '月給を入れてください' };
}

export type Rates = { ot: number; ot60: number; night: number; hol: number; /** 法定内残業の支払い（%。100 なら 1.00 倍） */ inOT: number };
export const DEFAULT_RATES: Rates = { ot: RATES.ot, ot60: RATES.ot60, night: RATES.night, hol: RATES.hol, inOT: 100 };

/** 時間（分）。Bucket の合計から作る */
export type Hours = { reg: number; inOT: number; ot: number; ot60: number; hol: number; night: number };
export const hoursOf = (b: Bucket): Hours => ({ reg: b.reg, inOT: b.inOT, ot: b.ot, ot60: b.ot60, hol: b.hol, night: b.night });

export type PayLine = { id: string; label: string; minutes: number; mult: number; amount: number };
export type PayResult = { unit: number; lines: PayLine[]; overtimeTotal: number; baseTotal: number; total: number };

/** 円未満を四捨五入（50 銭以上切り上げ） */
export const yenRound = (v: number) => Math.round(v + 1e-9);

/**
 * 残業代の内訳と合計。
 * 深夜は「割増分（25%）だけ」を別の行で足す（時間外 + 深夜 = 1.25 + 0.25 = 1.50 倍 になる）。
 * 月給・日給の人の所定内の賃金は給与に含まれるので出さない。時給の人は「所定内の賃金」も出す（includeBase）。
 */
export function calcPay(unit: number, h: Hours, r: Rates, includeBase: boolean): PayResult {
  const L = (id: string, label: string, minutes: number, mult: number): PayLine => ({ id, label, minutes, mult, amount: yenRound((unit * minutes * mult) / 60) });
  const lines: PayLine[] = [
    L('inOT', '法定内残業', h.inOT, r.inOT / 100),
    L('ot', '時間外（法定外残業）', h.ot, 1 + r.ot / 100),
    L('ot60', '時間外（月 60 時間を超えた分）', h.ot60, 1 + r.ot60 / 100),
    L('hol', '法定休日の労働', h.hol, 1 + r.hol / 100),
    L('night', '深夜の割増分（22〜5 時）', h.night, r.night / 100),
  ];
  const overtimeTotal = lines.reduce((s, l) => s + l.amount, 0);
  const baseLine = includeBase ? L('reg', '所定内の賃金', h.reg, 1) : null;
  const baseTotal = baseLine?.amount ?? 0;
  return { unit, lines: baseLine ? [baseLine, ...lines] : lines, overtimeTotal, baseTotal, total: overtimeTotal + baseTotal };
}

/** 早見表用: 単価と時間（時間単位）から割増の金額 */
export const premiumOf = (unit: number, hours: number, ratePct: number) => yenRound(unit * hours * (1 + ratePct / 100));
