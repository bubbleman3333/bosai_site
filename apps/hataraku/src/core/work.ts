/**
 * 勤務時間の計算。1 日の実働（日をまたぐ夜勤・休憩・丸め）と、1 か月のタイムカードを
 * 所定内・法定内残業・法定外残業（1 日 8 時間・1 週 40 時間）・月 60 時間超・深夜・法定休日に分ける。
 *
 * 前提（一般的な考え方。変形労働時間制・フレックスタイム制・みなし労働は扱わない）:
 * - 日をまたぐ勤務は、始業した日の労働として数える
 * - 1 週の 40 時間は、週の起算日（既定は日曜）から数える。法定休日の労働は週の時間に入れない
 * - 1 日の中では早い時刻から順に、所定内 → 法定内残業 → 法定外残業 と数える
 * - 月 60 時間は、法定外残業（法定休日の労働は含めない）を月の初めから順に数える
 */
import { addDays, dow, isNight, normalize, parseDuration, parseTime, roundEndDown, roundStartUp, type Rounding } from './time.ts';

export const LEGAL_DAY = 8 * 60;
export const LEGAL_WEEK = 40 * 60;
export const OT60 = 60 * 60;

/** その日の区分。auto は曜日の設定で決める */
export type DayKind = 'auto' | 'work' | 'off' | 'legal';
export type ResolvedKind = 'work' | 'off' | 'legal';

export type BreakSpec = { ranges: [number, number][]; minutes: number; ok: boolean };

/**
 * 休憩の読み取り。「60」「1:00」「45分」は長さ、「12:00-13:00」は時刻の範囲（, で複数）。
 * 範囲と長さを混ぜてもよい（例: 12:00-13:00, 15）
 */
export function parseBreak(raw: string | undefined): BreakSpec {
  const s = normalize(raw ?? '');
  if (!s) return { ranges: [], minutes: 0, ok: true };
  const ranges: [number, number][] = [];
  let minutes = 0;
  let ok = true;
  for (const part of s.split(/[,\s]+/).filter(Boolean)) {
    const r = /^(.+?)-(.+)$/.exec(part);
    if (r) {
      const a = parseTime(r[1]);
      const b = parseTime(r[2]);
      if (a === null || b === null) ok = false;
      else ranges.push([a, b <= a ? b + 1440 : b]);
    } else {
      const d = parseDuration(part);
      if (d === null) ok = false;
      else minutes += d;
    }
  }
  return { ranges, minutes, ok };
}

export type DayInput = { start: string; end: string; brk: string };

export type DayCalc = {
  /** 入力が空（出勤・退勤とも空） */
  empty: boolean;
  /** 読めない入力の説明 */
  error: string;
  /** 丸めたあとの始業・終業（分。終業は日をまたぐと 1440 以上） */
  start: number;
  end: number;
  overnight: boolean;
  /** 拘束時間（終業 − 始業） */
  span: number;
  /** 休憩の合計（実際に勤務時間から引いた分） */
  brk: number;
  /** 実働 */
  work: number;
  /** 実働のうち深夜（22〜5 時） */
  night: number;
  /** 働いた 1 分ごとの時刻（早い順）。月の分類に使う */
  minutes: number[];
  /** 休憩が法律の最低（6 時間超 45 分・8 時間超 60 分）に足りないとき、その最低の分 */
  breakShort: number;
};

const EMPTY: DayCalc = { empty: true, error: '', start: 0, end: 0, overnight: false, span: 0, brk: 0, work: 0, night: 0, minutes: [], breakShort: 0 };

/** 労働基準法 34 条の休憩の最低（6 時間を超えると 45 分、8 時間を超えると 60 分） */
export const minBreak = (work: number) => (work > LEGAL_DAY ? 60 : work > 360 ? 45 : 0);

/**
 * 1 日の実働を計算する。
 * 休憩を長さだけで入れたときは、深夜でない時間の真ん中あたりから引く（足りなければ深夜から）。
 * 深夜に休憩したときは「2:00-3:00」のように時刻で入れると正確になる。
 */
export function calcDay(input: DayInput, rounding?: Rounding): DayCalc {
  const sRaw = input.start.trim();
  const eRaw = input.end.trim();
  if (!sRaw && !eRaw) return EMPTY;
  let s = parseTime(sRaw);
  let e = parseTime(eRaw);
  if (s === null || e === null) return { ...EMPTY, empty: false, error: s === null && sRaw ? '出勤の時刻が読めません' : e === null && eRaw ? '退勤の時刻が読めません' : '出勤と退勤の両方を入れてください' };
  if (s >= 1440) s -= 1440;
  if (e <= s) e += 1440;
  if (e - s > 1440) return { ...EMPTY, empty: false, error: '勤務が 24 時間を超えています' };
  if (rounding?.mode === 'daily') {
    s = roundStartUp(s, rounding.unit);
    e = roundEndDown(e, rounding.unit);
    if (e < s) e = s;
  }
  const b = parseBreak(input.brk);
  if (!b.ok) return { ...EMPTY, empty: false, error: '休憩が読めません（例: 60、1:00、12:00-13:00）' };
  // 始業より前の時刻の休憩は翌日のこと（夜勤の 2:00-3:00 など）
  const ranges = b.ranges.map(([a, z]) => (a < s! ? [a + 1440, z + 1440] : [a, z]));
  const inBreak = (m: number) => ranges.some(([a, z]) => m >= a && m < z);
  let mins: number[] = [];
  for (let m = s; m < e; m++) if (!inBreak(m)) mins.push(m);
  // 長さだけの休憩: 深夜でない時間の真ん中から、足りなければ深夜の真ん中から引く
  let left = Math.min(b.minutes, mins.length);
  for (const pickNight of [false, true]) {
    if (!left) break;
    const pool = mins.filter((m) => isNight(m) === pickNight);
    if (!pool.length) continue;
    const take = Math.min(left, pool.length);
    const from = Math.max(0, Math.floor((pool.length - take) / 2));
    const drop = new Set(pool.slice(from, from + take));
    mins = mins.filter((m) => !drop.has(m));
    left -= take;
  }
  const work = mins.length;
  const brk = e - s - work;
  const need = minBreak(work);
  return {
    empty: false,
    error: '',
    start: s,
    end: e,
    overnight: e > 1440,
    span: e - s,
    brk,
    work,
    night: mins.filter(isNight).length,
    minutes: mins,
    breakShort: brk < need ? need : 0,
  };
}

// ---- 1 か月の分類 ----

export type Rules = {
  /** 1 日の所定労働時間（分） */
  shotei: number;
  /** 週の起算日（0=日曜） */
  weekStart: number;
  /** 法定休日の曜日（-1 は決めない） */
  legalDow: number;
  /** 所定休日の曜日 */
  offDows: number[];
};

export const DEFAULT_RULES: Rules = { shotei: 8 * 60, weekStart: 0, legalDow: 0, offDows: [6] };

export function resolveKind(date: string, kind: DayKind, rules: Rules): ResolvedKind {
  if (kind !== 'auto') return kind;
  const w = dow(date);
  if (w === rules.legalDow) return 'legal';
  if (rules.offDows.includes(w)) return 'off';
  return 'work';
}

export type Bucket = {
  /** 所定内 */
  reg: number;
  /** 法定内残業（所定を超え、1 日 8 時間・週 40 時間以内） */
  inOT: number;
  /** 法定外残業（月 60 時間まで） */
  ot: number;
  /** 法定外残業のうち月 60 時間を超えた分 */
  ot60: number;
  /** 法定休日の労働 */
  hol: number;
  /** 深夜（上のどれかと重なる） */
  night: number;
  /** 深夜の内訳 */
  nightReg: number;
  nightInOT: number;
  nightOT: number;
  nightOT60: number;
  nightHol: number;
  /** 週 40 時間を超えたことで法定外になった分（ot・ot60 の内数） */
  weekOT: number;
};

export const emptyBucket = (): Bucket => ({ reg: 0, inOT: 0, ot: 0, ot60: 0, hol: 0, night: 0, nightReg: 0, nightInOT: 0, nightOT: 0, nightOT60: 0, nightHol: 0, weekOT: 0 });

export const totalWork = (b: Bucket) => b.reg + b.inOT + b.ot + b.ot60 + b.hol;

export type MonthDay = { date: string; kind: DayKind; calc: DayCalc };
export type MonthRow = MonthDay & { resolved: ResolvedKind; b: Bucket };
export type MonthResult = { rows: MonthRow[]; total: Bucket; days: number; holDays: number };

/** 週の起算日の日付（その週のはじまり） */
export const weekOf = (date: string, weekStart: number) => addDays(date, -((dow(date) - weekStart + 7) % 7));

export function classifyMonth(days: MonthDay[], rules: Rules): MonthResult {
  const sorted = [...days].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  const total = emptyBucket();
  const weekCum = new Map<string, number>();
  let monthOT = 0;
  let workDays = 0;
  let holDays = 0;
  const rows: MonthRow[] = sorted.map((d) => {
    const resolved = resolveKind(d.date, d.kind, rules);
    const b = emptyBucket();
    if (d.calc.work > 0) {
      workDays++;
      if (resolved === 'legal') holDays++;
    }
    const wk = weekOf(d.date, rules.weekStart);
    let cum = weekCum.get(wk) ?? 0;
    const shotei = resolved === 'work' ? rules.shotei : 0;
    d.calc.minutes.forEach((m, i) => {
      const n = isNight(m);
      if (resolved === 'legal') {
        b.hol++;
        if (n) b.nightHol++;
        return;
      }
      let cat: 'reg' | 'inOT' | 'ot' = i < Math.min(shotei, LEGAL_DAY) ? 'reg' : i < LEGAL_DAY ? 'inOT' : 'ot';
      let weekly = false;
      if (cat !== 'ot') {
        if (cum >= LEGAL_WEEK) {
          cat = 'ot';
          weekly = true;
        } else cum++;
      }
      if (cat === 'ot') {
        monthOT++;
        if (weekly) b.weekOT++;
        if (monthOT > OT60) {
          b.ot60++;
          if (n) b.nightOT60++;
        } else {
          b.ot++;
          if (n) b.nightOT++;
        }
      } else if (cat === 'reg') {
        b.reg++;
        if (n) b.nightReg++;
      } else {
        b.inOT++;
        if (n) b.nightInOT++;
      }
    });
    weekCum.set(wk, cum);
    b.night = b.nightReg + b.nightInOT + b.nightOT + b.nightOT60 + b.nightHol;
    for (const k of Object.keys(total) as (keyof Bucket)[]) total[k] += b[k];
    return { ...d, resolved, b };
  });
  return { rows, total, days: workDays, holDays };
}
