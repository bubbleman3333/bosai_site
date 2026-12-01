/**
 * CSV・iCal の書き出し（文字列を作るだけ。保存は画面側）。
 */
import { monthDays, spanMin, toMin, fmtHours } from './calendar.ts';
import { summarizeMembers } from './summary.ts';
import type { Sheet } from './types.ts';
import { WEEK_JA } from './types.ts';

const csvCell = (v: string | number) => {
  const s = String(v);
  return /[",\r\n]/.test(s) || /^\s|\s$/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};

export type CsvOptions = {
  /** Excel で文字化けしないように先頭に BOM を付ける（行末は CRLF） */
  excel?: boolean;
  /** 表に出す文字: short（早）か name（早番） */
  label?: 'short' | 'name';
  /** 右側に集計（勤務日数・時間・夜勤・土日祝）を付ける */
  summary?: boolean;
};

/** シフト表の CSV（1 行目: 氏名と日付、2 行目以降: メンバーごと） */
export function toCsv(s: Sheet, o: CsvOptions = {}): string {
  const days = monthDays(s.year, s.month);
  const pm = new Map(s.patterns.map((p) => [p.id, p]));
  const label = o.label ?? 'short';
  const sum = o.summary !== false ? summarizeMembers(s) : null;
  const head = ['氏名', ...days.map((d) => `${s.month}/${d.day}(${WEEK_JA[d.dow]}${d.holiday ? '・祝' : ''})`)];
  if (sum) head.push('勤務日数', '勤務時間', '夜勤', '土日祝');
  const rows = [head];
  s.members.forEach((m, mi) => {
    const row = [m.name, ...days.map((_, i) => {
      const p = pm.get(s.cells[m.id]?.[i]);
      return p ? (label === 'short' ? p.short : p.name) : '';
    })];
    if (sum) row.push(String(sum[mi].workDays), fmtHours(sum[mi].hours), String(sum[mi].nights), String(sum[mi].weekendDays));
    rows.push(row);
  });
  // 日ごとの人数（勤務パターン別）
  for (const p of s.patterns.filter((x) => x.kind === 'work' || x.kind === 'night')) {
    rows.push([`${p.name}の人数`, ...days.map((_, i) => String(s.members.filter((m) => s.cells[m.id]?.[i] === p.id).length))]);
  }
  const eol = o.excel ? '\r\n' : '\n';
  const body = rows.map((r) => r.map(csvCell).join(',')).join(eol) + eol;
  return o.excel ? `\uFEFF${body}` : body;
}

/** 勤務パターンの凡例の CSV */
export function patternsCsv(s: Sheet): string {
  const rows = [['記号', '名前', '開始', '終了', '休憩（分）', '種類']];
  const KIND = { work: '勤務', night: '夜勤', ake: '明け', off: '休み' } as const;
  for (const p of s.patterns) rows.push([p.short, p.name, p.start, p.end, String(p.breakMin), KIND[p.kind]]);
  return rows.map((r) => r.map(csvCell).join(',')).join('\n') + '\n';
}

// ---------- iCal ----------

const icsEscape = (s: string) => s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');

/** 75 オクテットごとに折り返す（RFC 5545 3.1）。マルチバイト文字の途中では切らない */
export function foldLine(line: string): string {
  const enc = new TextEncoder();
  if (enc.encode(line).length <= 75) return line;
  const parts: string[] = [];
  let cur = '';
  let bytes = 0;
  let limit = 75;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    if (bytes + b > limit) {
      parts.push(cur);
      cur = '';
      bytes = 0;
      limit = 74; // 続きの行は先頭の空白 1 文字ぶん短く
    }
    cur += ch;
    bytes += b;
  }
  parts.push(cur);
  return parts.join('\r\n ');
}

const pad = (n: number) => String(n).padStart(2, '0');

/** ローカル日時（Asia/Tokyo）の YYYYMMDDTHHMMSS。分は 0〜2880（翌々日まで） */
function localStamp(y: number, m: number, d: number, minutes: number): string {
  const dt = new Date(Date.UTC(y, m - 1, d, 0, minutes));
  return `${dt.getUTCFullYear()}${pad(dt.getUTCMonth() + 1)}${pad(dt.getUTCDate())}T${pad(dt.getUTCHours())}${pad(dt.getUTCMinutes())}00`;
}

const dateStamp = (y: number, m: number, d: number) => {
  const dt = new Date(Date.UTC(y, m - 1, d));
  return `${dt.getUTCFullYear()}${pad(dt.getUTCMonth() + 1)}${pad(dt.getUTCDate())}`;
};

export type IcsOptions = {
  /** 休みも終日の予定として入れる */
  includeOff?: boolean;
  /** 作成日時（DTSTAMP）。テスト用に固定できる */
  now?: Date;
};

/** 1 人ぶんのシフトを iCalendar（.ics）にする。勤務は時刻つき、時刻のないパターンは終日 */
export function toIcs(s: Sheet, memberId: string, o: IcsOptions = {}): string {
  const m = s.members.find((x) => x.id === memberId);
  if (!m) return '';
  const pm = new Map(s.patterns.map((p) => [p.id, p]));
  const now = o.now ?? new Date();
  const stamp = `${now.getUTCFullYear()}${pad(now.getUTCMonth() + 1)}${pad(now.getUTCDate())}T${pad(now.getUTCHours())}${pad(now.getUTCMinutes())}${pad(now.getUTCSeconds())}Z`;
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Kinmu//Shift//JA',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${icsEscape(`${m.name} ${s.year}年${s.month}月のシフト`)}`,
    'X-WR-TIMEZONE:Asia/Tokyo',
    'BEGIN:VTIMEZONE',
    'TZID:Asia/Tokyo',
    'BEGIN:STANDARD',
    'DTSTART:19700101T000000',
    'TZOFFSETFROM:+0900',
    'TZOFFSETTO:+0900',
    'TZNAME:JST',
    'END:STANDARD',
    'END:VTIMEZONE',
  ];
  monthDays(s.year, s.month).forEach((d, i) => {
    const p = pm.get(s.cells[m.id]?.[i]);
    if (!p) return;
    if (p.kind === 'off' && !o.includeOff) return;
    const uid = `${s.id}-${m.id}-${s.year}${pad(s.month)}${pad(d.day)}@kinmu`;
    lines.push('BEGIN:VEVENT', `UID:${uid}`, `DTSTAMP:${stamp}`);
    if (p.start && p.end && (p.kind === 'work' || p.kind === 'night')) {
      const st = toMin(p.start);
      lines.push(`DTSTART;TZID=Asia/Tokyo:${localStamp(s.year, s.month, d.day, st)}`, `DTEND;TZID=Asia/Tokyo:${localStamp(s.year, s.month, d.day, st + spanMin(p))}`);
    } else {
      lines.push(`DTSTART;VALUE=DATE:${dateStamp(s.year, s.month, d.day)}`, `DTEND;VALUE=DATE:${dateStamp(s.year, s.month, d.day + 1)}`);
    }
    const desc = p.start && p.end ? `${p.start}〜${p.end}（休憩 ${p.breakMin} 分）` : p.name;
    lines.push(`SUMMARY:${icsEscape(`${p.name}（${s.title}）`)}`, `DESCRIPTION:${icsEscape(desc)}`, `TRANSP:${p.kind === 'off' ? 'TRANSPARENT' : 'OPAQUE'}`, 'END:VEVENT');
  });
  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

/** ファイル名に使えない文字を除く */
export const safeFileName = (s: string) => s.replace(/[\\/:*?"<>|\s]+/g, '_').replace(/^_+|_+$/g, '') || 'shift';
