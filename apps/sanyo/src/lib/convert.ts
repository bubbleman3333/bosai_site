/** 換算いろいろ: 時給⇔月給⇔年収、日割り、％、単価比較、割り勘（有理数で計算し、表示のときに端数処理） */
import { add, cmp, div, divRound, mul, rat, sub, type Rat, type Rounding } from './num.ts';

// ───────── 時給・日給・月給・年収 ─────────
export type WageUnit = 'hourly' | 'daily' | 'monthly' | 'annual';
export const WAGE_LABEL: Record<WageUnit, string> = { hourly: '時給', daily: '日給', monthly: '月給', annual: '年収' };

export type WageInput = {
  amount: Rat;
  unit: WageUnit;
  /** 1 日の労働時間 */
  hoursPerDay: Rat;
  /** 1 か月の勤務日数 */
  daysPerMonth: Rat;
  /** 賞与（月給の何か月分／年） */
  bonusMonths: Rat;
};

/** すべての単位に換算（有理数）。年収 = 月給 × (12 + 賞与月数) */
export function convertWage(w: WageInput): Record<WageUnit, Rat> & { hoursPerMonth: Rat; hoursPerYear: Rat } {
  const hoursPerMonth = mul(w.hoursPerDay, w.daysPerMonth);
  const yearMonths = add(rat(12n), w.bonusMonths);
  let monthly: Rat;
  const safe = (r: Rat) => (r.n === 0n ? rat(1n) : r);
  if (w.unit === 'hourly') monthly = mul(w.amount, hoursPerMonth);
  else if (w.unit === 'daily') monthly = mul(w.amount, w.daysPerMonth);
  else if (w.unit === 'monthly') monthly = w.amount;
  else monthly = div(w.amount, safe(yearMonths));
  // 時給・日給は「賞与を含めない月給」から。年収は賞与を含む
  return {
    hourly: div(monthly, safe(hoursPerMonth)),
    daily: div(monthly, safe(w.daysPerMonth)),
    monthly,
    annual: mul(monthly, yearMonths),
    hoursPerMonth,
    hoursPerYear: mul(hoursPerMonth, rat(12n)),
  };
}

// ───────── 日割り ─────────
export const daysInMonth = (y: number, m: number) => new Date(Date.UTC(y, m, 0)).getUTCDate();
export const daysInYear = (y: number) => ((y % 4 === 0 && y % 100 !== 0) || y % 400 === 0 ? 366 : 365);

/** 月額 × 日数 ÷ 分母日数（端数処理） */
export function prorate(amount: number, days: number, denom: number, mode: Rounding): number {
  if (denom <= 0) return 0;
  return Number(divRound(BigInt(amount) * BigInt(days), BigInt(denom), mode));
}

/** 期間（両端を含む、YYYY-MM-DD）の日数。月をまたぐ家賃の日割り用に、月ごとに分けて返す */
export function splitByMonth(from: string, to: string): Array<{ y: number; m: number; days: number; dim: number }> {
  const p = (s: string) => {
    const m = /^(\d{4})-(\d{1,2})-(\d{1,2})$/.exec(s);
    return m ? Date.UTC(+m[1], +m[2] - 1, +m[3]) : NaN;
  };
  const a = p(from);
  const b = p(to);
  if (!Number.isFinite(a) || !Number.isFinite(b) || b < a) return [];
  const out: Array<{ y: number; m: number; days: number; dim: number }> = [];
  for (let t = a; t <= b && out.length < 1200; ) {
    const d = new Date(t);
    const y = d.getUTCFullYear();
    const m = d.getUTCMonth() + 1;
    const dim = daysInMonth(y, m);
    const endOfMonth = Date.UTC(y, m - 1, dim);
    const end = Math.min(endOfMonth, b);
    out.push({ y, m, days: Math.round((end - t) / 86_400_000) + 1, dim });
    t = endOfMonth + 86_400_000;
  }
  return out;
}

// ───────── ％ ─────────
const HUNDRED = rat(100n);
/** A は B の何％か */
export const ratioPct = (a: Rat, b: Rat): Rat | null => (b.n === 0n ? null : mul(div(a, b), HUNDRED));
/** A から B への増減率（％） */
export const changePct = (from: Rat, to: Rat): Rat | null => (from.n === 0n ? null : mul(div(sub(to, from), from), HUNDRED));
/** B の X％ */
export const pctOf = (b: Rat, x: Rat): Rat => div(mul(b, x), HUNDRED);
/** A を X％ 増やす（負なら減らす） */
export const addPct = (a: Rat, x: Rat): Rat => mul(a, add(rat(1n), div(x, HUNDRED)));
/** X％ 増えて B になった元の値 */
export const beforePct = (b: Rat, x: Rat): Rat | null => {
  const k = add(rat(1n), div(x, HUNDRED));
  return k.n === 0n ? null : div(b, k);
};

// ───────── 単価比較 ─────────
export type UnitItem = { label: string; price: Rat; amount: Rat; count: Rat };

export type UnitResult = Array<{ index: number; label: string; perUnit: Rat | null; best: boolean; diffPct: Rat | null }>;

/** 1 単位あたりの価格（価格 ÷ (内容量 × 個数)）。最安との差（％）も返す */
export function compareUnit(items: UnitItem[]): UnitResult {
  const per = items.map((it) => {
    const q = mul(it.amount, it.count);
    return q.n > 0n ? div(it.price, q) : null;
  });
  const valid = per.filter((x): x is Rat => !!x && x.n >= 0n);
  const min = valid.length ? valid.reduce((m, x) => (cmp(x, m) < 0 ? x : m)) : null;
  return items.map((it, index) => {
    const p = per[index];
    return {
      index,
      label: it.label,
      perUnit: p,
      best: !!(p && min && cmp(p, min) === 0 && valid.length > 1),
      diffPct: p && min && min.n > 0n ? mul(div(sub(p, min), min), HUNDRED) : null,
    };
  });
}

// ───────── 割り勘 ─────────
export type WarikanGroup = { label: string; count: number; /** 比率（10 倍した整数。1.5 倍 → 15） */ weight10: number };
export type WarikanMode = 'collect-more' | 'organizer-pays' | 'exact';
export const WARIKAN_MODE_LABEL: Record<WarikanMode, string> = {
  'collect-more': '多めに集める（余りは幹事へ）',
  'organizer-pays': '少なめに集める（不足は幹事が負担）',
  exact: '1 円単位でぴったり',
};

export type WarikanResult = {
  /** グループごとの 1 人あたり */
  perPerson: Array<{ label: string; count: number; amount: number }>;
  collected: number;
  /** 集めた額 − 合計（＋なら余り、−なら不足） */
  diff: number;
  people: number;
  /** ぴったり 1 円単位で配分したとき（exact）: 1 円多く払う人数 */
  exactExtra?: number;
};

/**
 * 合計を人数と比率で分ける。unit 円単位にそろえる（collect-more は切り上げ、organizer-pays は切り捨て）。
 * exact は 1 円単位で、端数を一部の人が 1 円ずつ多く払う。
 */
export function warikan(total: number, groups: WarikanGroup[], unit: number, mode: WarikanMode): WarikanResult {
  const gs = groups.filter((g) => g.count > 0 && g.weight10 > 0);
  const people = gs.reduce((s, g) => s + g.count, 0);
  const W = gs.reduce((s, g) => s + g.count * g.weight10, 0);
  if (people === 0 || W === 0 || total < 0) return { perPerson: [], collected: 0, diff: 0, people: 0 };
  if (mode === 'exact') {
    const u = gs.map((g) => Number((BigInt(total) * BigInt(g.weight10)) / BigInt(W)));
    const collected0 = gs.reduce((s, g, i) => s + u[i] * g.count, 0);
    const extra = total - collected0; // 1 円ずつ多く払う人数（< people）
    return { perPerson: gs.map((g, i) => ({ label: g.label, count: g.count, amount: u[i] })), collected: total, diff: 0, people, exactExtra: extra };
  }
  const u = BigInt(Math.max(1, unit));
  const per = gs.map((g) => {
    const exact = rat(BigInt(total) * BigInt(g.weight10), BigInt(W));
    const inUnits = divRound(exact.n, exact.d * u, mode === 'collect-more' ? 'ceil' : 'floor');
    return Number(inUnits * u);
  });
  const collected = gs.reduce((s, g, i) => s + per[i] * g.count, 0);
  return { perPerson: gs.map((g, i) => ({ label: g.label, count: g.count, amount: per[i] })), collected, diff: collected - total, people };
}
