/**
 * 時間の計算（時刻の差・勤務時間の合計・時給）。時刻と時間は「分」で扱う。
 */

/**
 * 時刻を分に。「9:30」「09:30」「930」「0930」「9時30分」「9時」「21」「25:00」（翌 1 時）に対応。不正なら null
 */
export function parseClock(text: string): number | null {
  const t = text.normalize('NFKC').trim().replace(/\s+/g, '');
  if (!t) return null;
  let m = /^(\d{1,2})[:：時](\d{1,2})?分?$/.exec(t);
  if (m) return mins(Number(m[1]), Number(m[2] ?? 0));
  m = /^(\d{1,2})$/.exec(t);
  if (m) return mins(Number(m[1]), 0);
  m = /^(\d{1,2})(\d{2})$/.exec(t);
  if (m) return mins(Number(m[1]), Number(m[2]));
  return null;
}

function mins(h: number, mi: number): number | null {
  if (h > 47 || mi > 59) return null;
  return h * 60 + mi;
}

/** 時間の長さを分に。「7:30」「7時間30分」「7.5」（時間）「450分」「90m」 */
export function parseDuration(text: string): number | null {
  const t = text.normalize('NFKC').trim().replace(/\s+/g, '').replace(/,/g, '');
  if (!t) return null;
  let m = /^(-)?(\d{1,4}):(\d{1,2})$/.exec(t);
  if (m && Number(m[3]) < 60) return (m[1] ? -1 : 1) * (Number(m[2]) * 60 + Number(m[3]));
  m = /^(-)?(?:(\d{1,4})時間)?(?:(\d{1,4})分)?$/.exec(t);
  if (m && (m[2] || m[3])) return (m[1] ? -1 : 1) * (Number(m[2] ?? 0) * 60 + Number(m[3] ?? 0));
  m = /^(-)?(\d{1,6})(?:分|m|min)$/i.exec(t);
  if (m) return (m[1] ? -1 : 1) * Number(m[2]);
  m = /^(-)?(\d{1,4}(?:\.\d+)?)(?:h|時間)?$/i.exec(t);
  if (m) return (m[1] ? -1 : 1) * Math.round(Number(m[2]) * 60);
  return null;
}

/** 分 → 「7時間30分」 */
export function formatDuration(min: number): string {
  const sign = min < 0 ? '−' : '';
  const a = Math.abs(Math.round(min));
  const h = Math.floor(a / 60);
  const m = a % 60;
  if (h === 0) return `${sign}${m}分`;
  return `${sign}${h}時間${m ? `${m}分` : ''}`;
}

/** 分 → 「7:30」 */
export function formatHM(min: number): string {
  const sign = min < 0 ? '-' : '';
  const a = Math.abs(Math.round(min));
  return `${sign}${Math.floor(a / 60)}:${String(a % 60).padStart(2, '0')}`;
}

/** 分 → 時刻表示（24 時以降は「翌」） */
export function formatClock(min: number): string {
  const day = Math.floor(min / 1440);
  const r = ((min % 1440) + 1440) % 1440;
  return `${day > 0 ? '翌' : ''}${Math.floor(r / 60)}:${String(r % 60).padStart(2, '0')}`;
}

/** 分 → 10 進数の時間（7.5） */
export const toDecimalHours = (min: number) => Math.round((min / 60) * 100) / 100;

/** 開始〜終了の差（終了が開始より前なら日付をまたいだとみなす） */
export function clockDiff(start: number, end: number): { minutes: number; overnight: boolean } {
  if (end >= start) return { minutes: end - start, overnight: false };
  return { minutes: end + 1440 - start, overnight: true };
}

/** 深夜（22:00〜翌 5:00）に入る分数 */
export function nightMinutes(start: number, end: number): number {
  let n = 0;
  for (const [a, b] of [[-120, 300], [1320, 1740], [2760, 3180]]) n += Math.max(0, Math.min(end, b) - Math.max(start, a));
  return n;
}

export type WorkRow = { start: string; end: string; breakMin: string };
export type WorkCalc = {
  rows: Array<{ ok: boolean; minutes: number; night: number; overtime: number; overnight: boolean; error?: string }>;
  total: number;
  night: number;
  overtime: number;
  days: number;
};

/**
 * 勤務時間の合計。休憩は勤務時間から引く（深夜時間からは引かない簡易計算）。
 * overtime は 1 日 8 時間を超えた分。
 */
export function sumWork(rows: WorkRow[]): WorkCalc {
  const out: WorkCalc = { rows: [], total: 0, night: 0, overtime: 0, days: 0 };
  for (const r of rows) {
    if (!r.start.trim() && !r.end.trim()) {
      out.rows.push({ ok: false, minutes: 0, night: 0, overtime: 0, overnight: false });
      continue;
    }
    const s = parseClock(r.start);
    const e = parseClock(r.end);
    const br = r.breakMin.trim() ? parseDuration(/^\d+$/.test(r.breakMin.trim()) ? `${r.breakMin.trim()}分` : r.breakMin) : 0;
    if (s === null || e === null || br === null || br < 0) {
      out.rows.push({ ok: false, minutes: 0, night: 0, overtime: 0, overnight: false, error: '時刻（例 9:00）と休憩（分）を確かめてください' });
      continue;
    }
    const d = clockDiff(s, e);
    const end = s + d.minutes;
    const minutes = Math.max(0, d.minutes - br);
    const night = nightMinutes(s, end);
    const overtime = Math.max(0, minutes - 480);
    out.rows.push({ ok: true, minutes, night, overtime, overnight: d.overnight || e >= 1440 });
    out.total += minutes;
    out.night += night;
    out.overtime += overtime;
    out.days++;
  }
  return out;
}

/** 給与の目安（円未満は切り捨て）。割増は深夜・時間外それぞれ 25% */
export function pay(totalMin: number, wage: number, opts: { nightMin?: number; overtimeMin?: number; premium?: boolean } = {}) {
  const base = (totalMin / 60) * wage;
  const night = opts.premium ? ((opts.nightMin ?? 0) / 60) * wage * 0.25 : 0;
  const over = opts.premium ? ((opts.overtimeMin ?? 0) / 60) * wage * 0.25 : 0;
  return { base: Math.floor(base), night: Math.floor(night), overtime: Math.floor(over), total: Math.floor(base + night + over) };
}

/** 時間の足し引き（「1:30」「45分」などの一覧の合計） */
export function sumDurations(list: string[]): { total: number; invalid: number[] } {
  let total = 0;
  const invalid: number[] = [];
  list.forEach((s, i) => {
    if (!s.trim()) return;
    const v = parseDuration(s);
    if (v === null) invalid.push(i);
    else total += v;
  });
  return { total, invalid };
}
