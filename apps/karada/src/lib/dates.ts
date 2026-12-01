/**
 * 日付の計算（YYYY-MM-DD の文字列をそのまま扱い、時差や夏時間の影響を受けないよう UTC で数える）。
 */
const DAY = 86_400_000;

export const isYmd = (s: string) => /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(toDays(s)) && fromDays(toDays(s)) === s;

/** 1970-01-01 からの日数 */
export function toDays(ymd: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(ymd);
  if (!m) return NaN;
  return Date.UTC(+m[1], +m[2] - 1, +m[3]) / DAY;
}

export function fromDays(days: number): string {
  const d = new Date(days * DAY);
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}-${String(d.getUTCDate()).padStart(2, '0')}`;
}

export const addDays = (ymd: string, n: number) => fromDays(toDays(ymd) + n);
export const diffDays = (a: string, b: string) => toDays(b) - toDays(a);

/** 月を足す（月末は丸める: 1/31 + 1 か月 → 2/28） */
export function addMonths(ymd: string, n: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const total = y * 12 + (m - 1) + n;
  const ny = Math.floor(total / 12);
  const nm = total - ny * 12;
  const last = new Date(Date.UTC(ny, nm + 1, 0)).getUTCDate();
  return `${ny}-${String(nm + 1).padStart(2, '0')}-${String(Math.min(d, last)).padStart(2, '0')}`;
}

/** 端末のいまの日付（ローカル時刻） */
export function todayYmd(now = Date.now()): string {
  const d = new Date(now);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

const WD = ['日', '月', '火', '水', '木', '金', '土'];
export const weekday = (ymd: string) => WD[new Date(toDays(ymd) * DAY).getUTCDay()];

/** 2027年6月30日（水） */
export function jpDate(ymd: string, withWd = true): string {
  const [y, m, d] = ymd.split('-').map(Number);
  return `${y}年${m}月${d}日${withWd ? `（${weekday(ymd)}）` : ''}`;
}
