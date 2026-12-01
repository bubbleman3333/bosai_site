/** まとめて計算（複数商品の表）。行の計算・合計・CSV・貼り付けの読み取り */
import { calcResult, formatPermille, marginPermille } from './calc.ts';
import { toCsv } from './csv.ts';
import { normalizeDigits, parseAmountInput } from './parsePrice.ts';
import { platformOf } from './settings.ts';
import type { CalcResult, PlatformConfig, PlatformId } from './types.ts';

export const BATCH_MAX = 300;

export interface BatchRow {
  id: string;
  name: string;
  pf: PlatformId;
  price: number;
  cost: number;
  ship: number;
  other: number;
}

export type BatchTotals = { count: number; price: number; fee: number; ship: number; payout: number; cost: number; profit: number; marginPermille: number; losses: number };

export function calcRow(row: BatchRow, platforms: PlatformConfig[]): CalcResult | null {
  return calcResult({ price: row.price, cost: row.cost, shipping: row.ship, otherCost: row.other, sellerPaysShipping: true }, platformOf(platforms, row.pf));
}

/** 計算できる行だけを合計する */
export function batchTotals(rows: BatchRow[], platforms: PlatformConfig[]): BatchTotals {
  const t: BatchTotals = { count: 0, price: 0, fee: 0, ship: 0, payout: 0, cost: 0, profit: 0, marginPermille: 0, losses: 0 };
  for (const row of rows) {
    const r = calcRow(row, platforms);
    if (!r) continue;
    t.count++;
    t.price += row.price;
    t.fee += r.fee;
    t.ship += r.shipping;
    t.payout += r.payout;
    t.cost += row.cost + row.other;
    t.profit += r.profit;
    if (r.isLoss) t.losses++;
  }
  t.marginPermille = t.price > 0 ? marginPermille(t.profit, t.price) : 0;
  return t;
}

export const BATCH_HEADER = ['商品名', '出品先', '販売価格', '販売手数料', '送料', '手取り', '仕入れ値', 'その他経費', '利益', '利益率'];

export function batchToCsv(rows: BatchRow[], platforms: PlatformConfig[]): string {
  const out: (string | number)[][] = [];
  for (const row of rows) {
    const r = calcRow(row, platforms);
    if (!r) continue;
    out.push([row.name, platformOf(platforms, row.pf).name, row.price, r.fee, r.shipping, r.payout, row.cost, row.other, r.profit, formatPermille(r.marginPermille)]);
  }
  return toCsv(BATCH_HEADER, out);
}

const PF_WORDS: [RegExp, PlatformId][] = [
  [/メルカリ|mercari/i, 'mercari'],
  [/ラクマ|rakuma/i, 'rakuma'],
  [/yahoo|ヤフー|paypay|ペイペイ/i, 'yahoo'],
];

/** CSV の 1 行をセルに分ける（"…" の中のカンマ・"" に対応） */
export function splitCsvLine(line: string): string[] {
  if (line.includes('\t')) return line.split('\t');
  const cells: string[] = [];
  let cur = '';
  let q = false;
  for (let i = 0; i < line.length; i++) {
    const c = line[i];
    if (q) {
      if (c === '"' && line[i + 1] === '"') {
        cur += '"';
        i++;
      } else if (c === '"') q = false;
      else cur += c;
    } else if (c === '"') q = true;
    else if (c === ',') {
      cells.push(cur);
      cur = '';
    } else cur += c;
  }
  cells.push(cur);
  return cells;
}

/**
 * 表計算ソフトから貼り付けた行（タブ区切り）や CSV を読む。
 * 列: 商品名, 販売価格, 仕入れ値, 送料, その他経費（後ろ 3 つは省略可）。どこかの列に出品先の名前があればそれを使う。
 * 価格が読めない行（見出しなど）は飛ばす。
 */
export function parseBatchText(text: string, defaultPf: PlatformId, newId: () => string): BatchRow[] {
  const rows: BatchRow[] = [];
  for (const raw of text.replace(/^﻿/, '').split(/\r?\n/)) {
    if (!raw.trim()) continue;
    let cells = splitCsvLine(raw).map((c) => c.trim());
    let pf = defaultPf;
    const pfIdx = cells.findIndex((c, i) => i > 0 && PF_WORDS.some(([re]) => re.test(c)) && !/\d/.test(normalizeDigits(c)));
    if (pfIdx >= 0) {
      pf = PF_WORDS.find(([re]) => re.test(cells[pfIdx]))![1];
      cells = cells.filter((_, i) => i !== pfIdx);
    }
    const [name = '', ...nums] = cells;
    const vals = nums.map((c) => parseAmountInput(c, 0));
    const price = vals[0];
    if (!Number.isInteger(price) || price < 1) continue;
    const pick = (i: number) => (Number.isInteger(vals[i]) && vals[i] >= 0 ? vals[i] : 0);
    rows.push({ id: newId(), name: name.slice(0, 60), pf, price, cost: pick(1), ship: pick(2), other: pick(3) });
    if (rows.length >= BATCH_MAX) break;
  }
  return rows;
}

export function sanitizeBatch(raw: unknown): BatchRow[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .filter((x): x is BatchRow => !!x && typeof x === 'object' && typeof x.id === 'string' && typeof x.price === 'number')
    .map((x) => ({ ...x, name: String(x.name ?? ''), pf: (['mercari', 'rakuma', 'yahoo'] as const).includes(x.pf) ? x.pf : 'mercari', cost: x.cost || 0, ship: x.ship || 0, other: x.other || 0 }))
    .slice(0, BATCH_MAX);
}
