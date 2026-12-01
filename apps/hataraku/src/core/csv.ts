/**
 * タイムカードの CSV 出力・取り込みと、Excel などからの貼り付け。Excel で文字化けしないよう BOM を付ける。
 * 取り込みは見出しの名前で列を探す（並びが違っても読める）。見出しがなければ「日付, 出勤, 退勤, 休憩, 区分, メモ」の順とみなす。
 * 貼り付けはタブ区切り（Excel・スプレッドシート）・カンマ・空白のどれでも読む。日付は「12/1」「1」（日だけ）も読む。
 */
import type { LeaveRecord } from './leave.ts';
import { normalize, parseDate } from './time.ts';
import type { DayKind } from './work.ts';

export type DayEntry = { start: string; end: string; brk: string; kind: DayKind; memo: string };

function cell(v: string | number): string {
  const s = String(v);
  // 数式として解釈されないように（CSV インジェクション対策）
  const safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}
export const csvRow = (cols: Array<string | number>) => cols.map(cell).join(',');
export const withBom = (lines: string[]) => `﻿${lines.join('\r\n')}\r\n`;

/** CSV の 1 行ずつを配列に（ダブルクォート・改行を含むセルに対応）。sep はカンマかタブ */
export function parseCsv(text: string, sep = ','): string[][] {
  const s = text.replace(/^﻿/, '');
  const out: string[][] = [];
  let cur: string[] = [];
  let f = '';
  let q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          f += '"';
          i++;
        } else q = false;
      } else f += c;
    } else if (c === '"' && f === '') q = true;
    else if (c === sep) {
      cur.push(f);
      f = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      cur.push(f);
      f = '';
      if (cur.some((x) => x.trim() !== '')) out.push(cur);
      cur = [];
    } else f += c;
  }
  cur.push(f);
  if (cur.some((x) => x.trim() !== '')) out.push(cur);
  return out;
}

export const KIND_LABEL: Record<DayKind, string> = { auto: '', work: '出勤日', off: '所定休日', legal: '法定休日' };
export function parseKind(s: string): DayKind {
  const v = normalize(s ?? '');
  if (!v) return 'auto';
  if (/法定休/.test(v)) return 'legal';
  if (/所定休|公休|休日|休み/.test(v)) return 'off';
  if (/出勤|平日|勤務/.test(v)) return 'work';
  return 'auto';
}

export type TimecardRow = { date: string; entry: DayEntry; work: number; night: number; reg: number; inOT: number; ot: number; ot60: number; hol: number; brk: number };

const hm = (m: number) => (m ? `${Math.floor(m / 60)}:${String(m % 60).padStart(2, '0')}` : '');

export const TIMECARD_HEAD = ['日付', '出勤', '退勤', '休憩', '区分', 'メモ', '休憩(計)', '実働', '所定内', '法定内残業', '時間外', '時間外(60h超)', '法定休日', '深夜'];

export function timecardToCsv(rows: TimecardRow[]): string {
  const lines = [csvRow(TIMECARD_HEAD)];
  for (const r of rows) {
    lines.push(csvRow([r.date, r.entry.start, r.entry.end, r.entry.brk, KIND_LABEL[r.entry.kind], r.entry.memo, hm(r.brk), hm(r.work), hm(r.reg), hm(r.inOT), hm(r.ot), hm(r.ot60), hm(r.hol), hm(r.night)]));
  }
  return withBom(lines);
}

export type ImportResult = { days: { date: string; entry: DayEntry }[]; errors: string[] };

/**
 * タイムカードの取り込み（CSV・貼り付け）。ym（YYYY-MM）は「日だけ」「月/日」の行の年と月を補うのに使う。
 */
export function importTimecard(text: string, ym: string): ImportResult {
  const t = text.replace(/^﻿/, '');
  const firstLine = t.split(/\r?\n/).find((l) => l.trim()) ?? '';
  const sep = firstLine.includes('\t') ? '\t' : firstLine.includes(',') ? ',' : ' ';
  const rows = sep === ' ' ? t.split(/\r?\n/).filter((l) => l.trim()).map((l) => normalize(l).split(/\s+/)) : parseCsv(t, sep);
  const errors: string[] = [];
  if (!rows.length) return { days: [], errors: ['データがありません'] };
  const [y, m] = ym.split('-').map(Number);
  const head = rows[0].map((h) => normalize(h));
  const hasHead = head.some((h) => /^(日付|日|出勤|始業|開始)/.test(h)) && !parseDate(head[0] ?? '', y);
  const find = (re: RegExp, def: number) => {
    if (!hasHead) return def;
    const i = head.findIndex((h) => re.test(h));
    return i;
  };
  const col = {
    date: find(/^(日付|年月日|日$|日にち)/, 0),
    start: find(/^(出勤|始業|開始|出社)/, 1),
    end: find(/^(退勤|終業|終了|退社)/, 2),
    brk: find(/^休憩(?!\(計\))/, 3),
    kind: find(/^(区分|種別|勤務区分)/, 4),
    memo: find(/^(メモ|備考)/, 5),
  };
  if (hasHead && (col.date < 0 || col.start < 0 || col.end < 0)) return { days: [], errors: ['「日付」「出勤」「退勤」の列が見つかりません'] };
  const out: ImportResult['days'] = [];
  const seen = new Set<string>();
  rows.slice(hasHead ? 1 : 0).forEach((r, i) => {
    const line = i + (hasHead ? 2 : 1);
    const get = (k: number) => (k >= 0 ? (r[k] ?? '').trim() : '');
    const rawDate = get(col.date);
    let date: string | null = parseDate(rawDate, y);
    if (!date && /^\d{1,2}日?$/.test(normalize(rawDate).replace(/\(.*\)|（.*）/, ''))) {
      const d = Number(normalize(rawDate).replace(/\D/g, ''));
      date = parseDate(`${y}-${m}-${d}`);
    }
    if (!date) {
      errors.push(`${line} 行目: 日付が読めません（${rawDate || '空'}）`);
      return;
    }
    // 見出しなしで、2 列目が曜日（月・火など）のときは 1 列ずらす
    let shift = 0;
    if (!hasHead && /^[日月火水木金土]曜?日?$|^\([日月火水木金土]\)$/.test(normalize(get(1)))) shift = 1;
    const start = get(col.start + shift);
    const end = get(col.end + shift);
    const brk = get(col.brk + shift);
    const entry: DayEntry = { start: normalize(start), end: normalize(end), brk: normalize(brk), kind: parseKind(get(col.kind + shift)), memo: get(col.memo + shift).slice(0, 60) };
    if (seen.has(date)) errors.push(`${line} 行目: ${date} が重なっています（後の行を使いました）`);
    seen.add(date);
    out.push({ date, entry });
  });
  return { days: out, errors };
}

export const LEAVE_HEAD = ['日付', '単位', '時間', 'メモ'];
const UNIT_LABEL = { day: '1 日', half: '半日', hour: '時間単位' } as const;

export function leaveToCsv(list: LeaveRecord[]): string {
  return withBom([csvRow(LEAVE_HEAD), ...[...list].sort((a, b) => (a.date < b.date ? -1 : 1)).map((r) => csvRow([r.date, UNIT_LABEL[r.unit], r.unit === 'hour' ? r.hours : '', r.memo]))]);
}
