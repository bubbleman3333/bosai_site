/**
 * 年次有給休暇（労働基準法 39 条）。付与日数（通常・比例付与）、付与日、時効（2 年）を考えた残り、年 5 日の取得義務。
 * 前提: 入社日から 6 か月ごと・1 年ごとに付与（会社がそろえて付与する「斉一的付与」や前倒しは扱わない）。
 * 出勤率 8 割以上を満たしている前提。使った日は古い付与分から引く（会社の規程で違うことがある）。
 */
import { YUUKYUU_TABLE } from './config.ts';
import { addDays, addMonths, isDate } from './time.ts';

export type Kubun = 'normal' | 4 | 3 | 2 | 1 | 'none';

export type WorkPattern = {
  /** 週の所定労働日数（0 は決まっていない → 年間の日数で判定） */
  weekDays: number;
  /** 週の所定労働時間 */
  weekHours: number;
  /** 1 年間の所定労働日数（週の日数が決まっていないとき） */
  yearDays: number;
};

/**
 * 区分。週 30 時間以上、または週 5 日以上（年 217 日以上）は通常の付与。
 * それ以外は週の日数（決まっていなければ年の日数）で比例付与。
 */
export function kubunOf(p: WorkPattern): Kubun {
  if (p.weekHours >= 30) return 'normal';
  if (p.weekDays > 0) {
    if (p.weekDays >= 5) return 'normal';
    return Math.floor(p.weekDays) as 4 | 3 | 2 | 1;
  }
  const y = p.yearDays;
  if (y >= 217) return 'normal';
  if (y >= 169) return 4;
  if (y >= 121) return 3;
  if (y >= 73) return 2;
  if (y >= 48) return 1;
  return 'none';
}

export const kubunLabel = (k: Kubun) => (k === 'normal' ? '通常の付与' : k === 'none' ? '付与の対象外（年 48 日未満）' : `比例付与（週 ${k} 日の区分）`);

/** n 回目（0 = 6 か月）の付与日数 */
export function grantDays(k: Kubun, n: number): number {
  if (k === 'none' || n < 0) return 0;
  const t = YUUKYUU_TABLE[k];
  return t[Math.min(n, t.length - 1)];
}

/** n 回目の付与日（入社日 + 6 か月 + n 年） */
export const grantDate = (hire: string, n: number) => addMonths(hire, 6 + 12 * n);
/** 時効で消える日（付与日から 2 年。この日から使えない） */
export const expireDate = (grant: string) => addMonths(grant, 24);

export type Grant = { n: number; date: string; days: number; expires: string };

/** 今日までに付与された分（古い順）と、次の付与 */
export function grantsUntil(hire: string, k: Kubun, today: string): { grants: Grant[]; next: Grant | null } {
  if (!isDate(hire) || k === 'none') return { grants: [], next: null };
  const grants: Grant[] = [];
  for (let n = 0; n < 80; n++) {
    const date = grantDate(hire, n);
    const g = { n, date, days: grantDays(k, n), expires: expireDate(date) };
    if (date > today) return { grants, next: g };
    grants.push(g);
  }
  return { grants, next: null };
}

export type LeaveUnit = 'day' | 'half' | 'hour';
export type LeaveRecord = { id: string; date: string; unit: LeaveUnit; hours: number; memo: string };

/** 1 件が何日分か（時間単位は 1 日の所定労働時間で割る） */
export const recordDays = (r: LeaveRecord, dailyHours: number) => (r.unit === 'day' ? 1 : r.unit === 'half' ? 0.5 : dailyHours > 0 ? r.hours / dailyHours : 0);

export type GrantState = Grant & { used: number; left: number; expired: boolean; lost: number };

export type Balance = {
  grants: GrantState[];
  /** 今日の時点で使える残り（時効で消えていない分） */
  left: number;
  /** 今日より後の日付の記録（予定）の合計 */
  planned: number;
  /** 付与を超えて使った分（記録の誤りか、付与日のずれ） */
  over: number;
  /** 時効で消えた日数の合計 */
  lost: number;
  /** 次に時効で消える分 */
  nextExpire: { date: string; days: number } | null;
};

/**
 * 残り日数。priorUsed（このツールに記録していない、今使える分から使った日数）を先に引き、
 * 記録は日付の順に、その日に使える（付与日以降・時効前の）いちばん古い付与分から引く。
 */
export function balance(hire: string, k: Kubun, records: LeaveRecord[], dailyHours: number, today: string, priorUsed = 0): Balance {
  const { grants } = grantsUntil(hire, k, today);
  const st: GrantState[] = grants.map((g) => ({ ...g, used: 0, left: g.days, expired: today >= g.expires, lost: 0 }));
  let over = 0;
  const take = (amount: number, on: string) => {
    let rest = amount;
    for (const g of st) {
      if (rest <= 1e-9) break;
      if (g.date > on || on >= g.expires || g.left <= 0) continue;
      const t = Math.min(g.left, rest);
      g.left -= t;
      g.used += t;
      rest -= t;
    }
    if (rest > 1e-9) over += rest;
  };
  if (priorUsed > 0) take(priorUsed, today);
  let planned = 0;
  const sorted = [...records].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0));
  for (const r of sorted) {
    const d = recordDays(r, dailyHours);
    if (r.date > today) planned += d;
    else take(d, r.date);
  }
  let left = 0;
  let lost = 0;
  for (const g of st) {
    if (g.expired) {
      g.lost = g.left;
      lost += g.left;
    } else left += g.left;
  }
  const alive = st.filter((g) => !g.expired && g.left > 0);
  const nextExpire = alive.length ? { date: alive[0].expires, days: alive[0].left } : null;
  const r2 = (v: number) => Math.round(v * 1000) / 1000;
  return { grants: st, left: r2(left), planned: r2(planned), over: r2(over), lost: r2(lost), nextExpire };
}

export type FiveDay = {
  /** 対象の付与（10 日以上） */
  grant: Grant;
  start: string;
  /** この日までに 5 日（この日を含む） */
  deadline: string;
  /** 取った日数（全日・半日。時間単位は含めない） */
  taken: number;
  planned: number;
  need: number;
  daysLeft: number;
};

/**
 * 年 5 日の取得義務の進み具合。10 日以上付与された日（基準日）から 1 年以内に 5 日。
 * 時間単位の取得は 5 日に含めない。今日が入る期間（なければ直近の期間）を返す。
 */
export function fiveDay(hire: string, k: Kubun, records: LeaveRecord[], today: string): FiveDay | null {
  const { grants } = grantsUntil(hire, k, today);
  const g = [...grants].reverse().find((x) => x.days >= 10);
  if (!g) return null;
  const end = addMonths(g.date, 12);
  let taken = 0;
  let planned = 0;
  for (const r of records) {
    if (r.unit === 'hour' || r.date < g.date || r.date >= end) continue;
    const d = r.unit === 'day' ? 1 : 0.5;
    if (r.date <= today) taken += d;
    else planned += d;
  }
  const deadline = addDays(end, -1);
  const msDay = 86400000;
  const daysLeft = Math.round((Date.parse(deadline) - Date.parse(today)) / msDay);
  return { grant: g, start: g.date, deadline, taken, planned, need: Math.max(0, 5 - taken), daysLeft };
}
