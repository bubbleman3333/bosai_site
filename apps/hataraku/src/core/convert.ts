/**
 * 時給 ⇔ 月給 ⇔ 年収 の換算と、最低賃金（時間額）との比較。
 * 都道府県の最低賃金は年度で変わるので内蔵しない（入力式。厚生労働省の一覧へ案内する）。
 */

export type ConvBase = { dailyHours: number; daysPerMonth: number; bonus: number };

export type ConvResult = { hourly: number; daily: number; monthly: number; annual: number; monthHours: number };

/** どれか 1 つの金額から、ほかを出す */
export function convert(from: 'hourly' | 'monthly' | 'annual', amount: number, b: ConvBase): ConvResult | null {
  const monthHours = b.dailyHours * b.daysPerMonth;
  if (!(amount > 0) || !(monthHours > 0)) return null;
  let monthly: number;
  if (from === 'hourly') monthly = amount * monthHours;
  else if (from === 'monthly') monthly = amount;
  else monthly = Math.max(0, amount - b.bonus) / 12;
  const hourly = monthly / monthHours;
  return { hourly, daily: hourly * b.dailyHours, monthly, annual: monthly * 12 + b.bonus, monthHours };
}

export type MinWageInput = {
  type: 'hourly' | 'daily' | 'monthly';
  /** 比べる賃金（除く手当を引く前） */
  amount: number;
  /** 除く手当（通勤・家族・精皆勤・残業代など）の合計 */
  excluded: number;
  dailyHours: number;
  /** 月平均所定労働時間（月給のとき） */
  monthHours: number;
  /** 最低賃金（時間額） */
  minWage: number;
};

export type MinWageResult = { perHour: number; diff: number; ok: boolean } | null;

export function compareMinWage(p: MinWageInput): MinWageResult {
  const base = Math.max(0, p.amount - p.excluded);
  let perHour: number;
  if (p.type === 'hourly') perHour = base;
  else if (p.type === 'daily') {
    if (!(p.dailyHours > 0)) return null;
    perHour = base / p.dailyHours;
  } else {
    if (!(p.monthHours > 0)) return null;
    perHour = base / p.monthHours;
  }
  if (!(base > 0) || !(p.minWage > 0)) return null;
  const v = Math.round(perHour * 100) / 100;
  return { perHour: v, diff: Math.round((v - p.minWage) * 100) / 100, ok: v >= p.minWage };
}
