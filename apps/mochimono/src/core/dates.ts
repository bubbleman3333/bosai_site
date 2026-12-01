/** 日付の計算（やることの期限）と、カレンダー（.ics）の書き出し。日付は端末の暦（日本時間を想定）で扱う */
import type { Item, List } from './types.ts';

const pad = (n: number) => String(n).padStart(2, '0');
export const ymd = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const todayStr = (now = Date.now()) => ymd(new Date(now));

export function parseYmd(s: string): Date | null {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s);
  if (!m) return null;
  const d = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  return d.getMonth() === Number(m[2]) - 1 ? d : null;
}

/** 日付に日数を足す（YYYY-MM-DD） */
export function addDays(s: string, n: number): string {
  const d = parseYmd(s);
  if (!d) return s;
  d.setDate(d.getDate() + n);
  return ymd(d);
}

/** a から b まで何日（b が後なら正） */
export function diffDays(a: string, b: string): number {
  const x = parseYmd(a);
  const y = parseYmd(b);
  if (!x || !y) return 0;
  return Math.round((Date.UTC(y.getFullYear(), y.getMonth(), y.getDate()) - Date.UTC(x.getFullYear(), x.getMonth(), x.getDate())) / 86400000);
}

/** 期限の日付（基準日の due 日前） */
export const dueDate = (base: string, due: number) => addDays(base, -due);

const WD = ['日', '月', '火', '水', '木', '金', '土'];
/** 12/24（水） */
export function mdw(s: string): string {
  const d = parseYmd(s);
  return d ? `${d.getMonth() + 1}/${d.getDate()}（${WD[d.getDay()]}）` : s;
}

/** 「○日前まで」の言い方 */
export function dueText(due: number): string {
  if (due === 0) return '当日';
  if (due < 0) return `${-due}日後まで`;
  if (due % 7 === 0 && due >= 14) return `${due / 7}週間前まで`;
  if (due >= 28 && due % 30 === 0) return `${due / 30}か月前まで`;
  return `${due}日前まで`;
}

export type DueState = { date: string; left: number; state: 'done' | 'over' | 'today' | 'soon' | 'later' };

/** 期限の状態（過ぎた・今日・7 日以内・まだ先） */
export function dueState(item: Pick<Item, 'due' | 'done'>, base: string | undefined, today: string): DueState | null {
  if (item.due === undefined || !base || !parseYmd(base)) return null;
  const date = dueDate(base, item.due);
  const left = diffDays(today, date);
  const state = item.done ? 'done' : left < 0 ? 'over' : left === 0 ? 'today' : left <= 7 ? 'soon' : 'later';
  return { date, left, state };
}

// ---- iCalendar（RFC 5545） ----

/** テキストの値のエスケープ（\ ; , 改行） */
export const icsEscape = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** 75 オクテットごとに折り返す（UTF-8 の文字の途中で切らない） */
export function icsFold(line: string): string {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = '';
  let bytes = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    const limit = out.length === 0 ? 75 : 74;
    if (bytes + b > limit) {
      out.push(cur);
      cur = '';
      bytes = 0;
    }
    cur += ch;
    bytes += b;
  }
  out.push(cur);
  return out.join('\r\n ');
}

const compact = (s: string) => s.replace(/-/g, '');

/** 期限つきのやることを終日の予定にする。チェック済みは入れない */
export function buildIcs(list: Pick<List, 'id' | 'title' | 'items' | 'date'>, stamp: Date, opt: { includeDone?: boolean } = {}): string {
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mochimono//JA', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', `X-WR-CALNAME:${icsEscape(list.title)}`];
  const st = stamp.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  if (list.date && parseYmd(list.date)) {
    for (const it of list.items) {
      if (it.due === undefined || (it.done && !opt.includeDone)) continue;
      const d = dueDate(list.date, it.due);
      lines.push(
        'BEGIN:VEVENT',
        `UID:${list.id}-${it.id}@mochimono`,
        `DTSTAMP:${st}`,
        `DTSTART;VALUE=DATE:${compact(d)}`,
        `DTEND;VALUE=DATE:${compact(addDays(d, 1))}`,
        `SUMMARY:${icsEscape(`${it.name}（${list.title}）`)}`,
        `DESCRIPTION:${icsEscape(`${dueText(it.due)}${it.note ? `\n${it.note}` : ''}`)}`,
        'TRANSP:TRANSPARENT',
        'END:VEVENT',
      );
    }
  }
  lines.push('END:VCALENDAR');
  return lines.map(icsFold).join('\r\n') + '\r\n';
}

export const icsCount = (list: Pick<List, 'items' | 'date'>) => (list.date ? list.items.filter((i) => i.due !== undefined && !i.done).length : 0);
