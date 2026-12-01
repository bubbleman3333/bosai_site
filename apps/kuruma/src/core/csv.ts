/**
 * 給油の記録の CSV 出力・読み込み。Excel で文字化けしないよう BOM を付ける。
 * 列: 日付,走行距離(km),給油量,金額(円),単価(円),満タン,記録漏れ,メモ
 * 読み込みは見出しの名前で列を探す（並びが違っても読める）。日付は 2026/1/5・2026-01-05 のどちらでも。
 */
import type { Fill } from './fuel.ts';
import { unitPrice } from './fuel.ts';

export const CSV_HEAD = ['日付', '走行距離(km)', '給油量', '金額(円)', '単価(円)', '満タン', '記録漏れ', 'メモ'];

function cell(v: string | number): string {
  const s = String(v);
  // 数式として解釈されないように（CSV インジェクション対策）
  const safe = /^[=+\-@\t\r]/.test(s) && !/^-?\d/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}
const row = (cols: Array<string | number>) => cols.map(cell).join(',');

export function fillsToCsv(list: Fill[]): string {
  const lines = [row(CSV_HEAD)];
  for (const f of list) lines.push(row([f.date, f.odo, f.liters, f.amount, unitPrice(f), f.full ? '○' : '', f.missed ? '○' : '', f.memo ?? '']));
  return `﻿${lines.join('\r\n')}\r\n`;
}

/** CSV の 1 行ずつを配列に（ダブルクォート・改行を含むセルに対応） */
export function parseCsv(text: string): string[][] {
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
    } else if (c === '"') q = true;
    else if (c === ',') {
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

const num = (s: string | undefined) => {
  const v = Number((s ?? '').replace(/[０-９．]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/[,，\s円kmLl]/g, ''));
  return Number.isFinite(v) && v >= 0 ? v : NaN;
};
const truthy = (s: string | undefined) => /^(○|◯|1|true|yes|はい|満タン|y)$/i.test((s ?? '').trim());

export function normDate(s: string): string | null {
  const m = /^(\d{4})[-/.年](\d{1,2})[-/.月](\d{1,2})日?$/.exec(s.trim());
  if (!m) return null;
  const [y, mo, d] = [Number(m[1]), Number(m[2]), Number(m[3])];
  const dt = new Date(Date.UTC(y, mo - 1, d));
  if (dt.getUTCFullYear() !== y || dt.getUTCMonth() !== mo - 1 || dt.getUTCDate() !== d) return null;
  return `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export type CsvImport = { fills: Omit<Fill, 'id'>[]; errors: string[] };

export function csvToFills(text: string): CsvImport {
  const rows = parseCsv(text);
  const errors: string[] = [];
  if (!rows.length) return { fills: [], errors: ['データがありません'] };
  const head = rows[0].map((h) => h.trim());
  const find = (...names: string[]) => head.findIndex((h) => names.some((n) => h.startsWith(n)));
  let idx = { date: find('日付', 'date'), odo: find('走行距離', 'オドメーター', 'odo'), liters: find('給油量', 'liters'), amount: find('金額', 'amount'), unit: find('単価'), full: find('満タン', 'full'), missed: find('記録漏れ', 'missed'), memo: find('メモ', 'memo') };
  let start = 1;
  if (idx.date < 0 || idx.odo < 0 || idx.liters < 0) {
    // 見出しがないときは既定の並び
    idx = { date: 0, odo: 1, liters: 2, amount: 3, unit: 4, full: 5, missed: 6, memo: 7 };
    start = normDate(rows[0][0] ?? '') ? 0 : 1;
  }
  const fills: Omit<Fill, 'id'>[] = [];
  rows.slice(start).forEach((r, i) => {
    const line = i + start + 1;
    const date = normDate(r[idx.date] ?? '');
    const odo = num(r[idx.odo]);
    const liters = num(r[idx.liters]);
    let amount = idx.amount >= 0 ? num(r[idx.amount]) : NaN;
    if (Number.isNaN(amount) && idx.unit >= 0) amount = num(r[idx.unit]) * liters;
    if (!date || Number.isNaN(odo) || Number.isNaN(liters) || liters <= 0) {
      errors.push(`${line} 行目: 日付・走行距離・給油量を読めませんでした`);
      return;
    }
    fills.push({
      date,
      odo: Math.round(odo),
      liters: Math.round(liters * 100) / 100,
      amount: Number.isNaN(amount) ? 0 : Math.round(amount),
      full: idx.full >= 0 ? truthy(r[idx.full]) : true,
      missed: idx.missed >= 0 ? truthy(r[idx.missed]) : false,
      memo: idx.memo >= 0 ? (r[idx.memo] ?? '').replace(/^'/, '').slice(0, 100) : '',
    });
  });
  return { fills, errors };
}
