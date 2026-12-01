/** 日付（YYYY-MM-DD、端末の時刻帯）の小さな計算。DOM に触れない */

export const pad2 = (n: number) => String(n).padStart(2, '0');

export function ymd(d: Date = new Date()): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function parseYmd(s: string): Date {
  const [y, m, d] = s.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDays(s: string, n: number): string {
  const d = parseYmd(s);
  d.setDate(d.getDate() + n);
  return ymd(d);
}

/** b − a の日数 */
export function diffDays(a: string, b: string): number {
  return Math.round((parseYmd(b).getTime() - parseYmd(a).getTime()) / 86_400_000);
}

export const isYmd = (s: unknown): s is string => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s);

const WD = ['日', '月', '火', '水', '木', '金', '土'];
/** 12/3（水） */
export function labelMd(s: string): string {
  const d = parseYmd(s);
  return `${d.getMonth() + 1}/${d.getDate()}（${WD[d.getDay()]}）`;
}

/** 間隔の日数を「今日」「明日」「3日後」「2か月後」に */
export function intervalLabel(days: number): string {
  if (days <= 0) return '今日';
  if (days === 1) return '明日';
  if (days < 30) return `${days}日後`;
  if (days < 365) return `${Math.round(days / 30)}か月後`;
  const y = days / 365;
  return `${y >= 10 ? Math.round(y) : Math.round(y * 10) / 10}年後`;
}
