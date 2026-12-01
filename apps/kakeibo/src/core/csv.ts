/**
 * CSV の読み込み（銀行・カードの明細の一般的な形式）と書き出し。
 * 列の名前（日付・摘要・お支払金額・出金・入金など）から自動で判断し、摘要からカテゴリを推測する。
 */
import { CAT_KEYWORDS, PAY_LABEL } from './defaults.ts';
import { isYmd, ymd } from './date.ts';
import { nfkc, parseYen } from './money.ts';
import type { Book, Category, Entry, Kind, PayMethod } from './types.ts';

/** バイト列を文字列に（UTF-8 で読めなければ Shift_JIS。日本の銀行・カードの CSV に多い） */
export function decodeBytes(buf: ArrayBuffer | Uint8Array): string {
  const u8 = buf instanceof Uint8Array ? buf : new Uint8Array(buf);
  try {
    return new TextDecoder('utf-8', { fatal: true }).decode(u8).replace(/^﻿/, '');
  } catch {
    return new TextDecoder('shift_jis').decode(u8);
  }
}

/** CSV（カンマ・タブ区切り、ダブルクォート、改行入りの値）を表に */
export function parseCsv(text: string): string[][] {
  const s = text.replace(/^﻿/, '');
  const firstLine = s.split(/\r?\n/, 1)[0] ?? '';
  const sep = (firstLine.match(/\t/g)?.length ?? 0) > (firstLine.match(/,/g)?.length ?? 0) ? '\t' : ',';
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          cell += '"';
          i++;
        } else q = false;
      } else cell += c;
    } else if (c === '"' && cell === '') q = true;
    else if (c === sep) {
      row.push(cell);
      cell = '';
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
    } else cell += c;
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.map((r) => r.map((x) => x.trim())).filter((r) => r.some((x) => x !== ''));
}

/** 日付の文字列を YYYY-MM-DD に。2026/12/1・2026-12-01・2026年12月1日・20261201・26/12/01 */
export function parseDate(raw: string): string | null {
  const s = nfkc(raw).replace(/\s/g, '').replace(/\(.\)$/, '');
  let m = /^(\d{4})[/\-.年](\d{1,2})[/\-.月](\d{1,2})日?/.exec(s);
  if (!m) {
    const k = /^(\d{4})(\d{2})(\d{2})$/.exec(s);
    if (k) m = k;
  }
  if (!m) {
    const k = /^(\d{2})[/\-.](\d{1,2})[/\-.](\d{1,2})$/.exec(s);
    if (k) m = [k[0], `20${k[1]}`, k[2], k[3]] as unknown as RegExpExecArray;
  }
  if (!m) return null;
  const out = ymd(Number(m[1]), Number(m[2]), Number(m[3]));
  return isYmd(out) && out === `${m[1]}-${String(m[2]).padStart(2, '0')}-${String(m[3]).padStart(2, '0')}` ? out : null;
}

type Cols = { date: number; desc: number; out: number; in: number; amount: number; kind: number; cat: number; pay: number };

const H = {
  date: /^(日付|年月日|取引日|利用日|ご利用日|お取引日|ご利用年月日|利用年月日|お取引年月日|取扱日|date)$/i,
  desc: /(摘要|内容|利用店名|ご利用店名|ご利用先|取引内容|お取引内容|店名|利用先|明細|description|メモ|備考)/i,
  out: /^(出金|お引出し?|引出し?|お支払金額|支払金額|支払額|お支払い金額|出金金額|お引出金額|支出|ご利用金額|利用金額|ご利用額|利用額)(（円）|\(円\))?$/,
  in: /^(入金|お預入れ?|預入れ?|入金金額|お預入金額|収入)(（円）|\(円\))?$/,
  amount: /^(金額|amount|取引金額|金額（円）|金額\(円\))$/i,
  kind: /^(種類|収支|区分)$/,
  cat: /^(カテゴリ|カテゴリー|費目|項目)$/,
  pay: /^(支払方法|支払い方法)$/,
};

function findCols(head: string[]): Cols | null {
  const idx = (re: RegExp, skip: number[] = []) => head.findIndex((h, i) => !skip.includes(i) && re.test(h.replace(/\s/g, '')));
  const date = idx(H.date);
  if (date < 0) return null;
  const out = idx(H.out);
  const inn = idx(H.in);
  const amount = out < 0 && inn < 0 ? idx(H.amount) : -1;
  const kind = idx(H.kind);
  const cat = idx(H.cat);
  const pay = idx(H.pay);
  const desc = idx(H.desc, [date, out, inn, amount, kind, cat, pay]);
  if (out < 0 && inn < 0 && amount < 0) return null;
  return { date, desc, out, in: inn, amount, kind, cat, pay };
}

/** 見出しのない CSV: 日付として読める列と、金額として読める列を探す */
function guessCols(rows: string[][]): Cols | null {
  const sample = rows.slice(0, 20);
  const width = Math.max(...sample.map((r) => r.length));
  let date = -1;
  for (let c = 0; c < width && date < 0; c++) if (sample.filter((r) => r[c] && parseDate(r[c])).length >= Math.ceil(sample.length * 0.6)) date = c;
  if (date < 0) return null;
  let amount = -1;
  let desc = -1;
  for (let c = 0; c < width; c++) {
    if (c === date) continue;
    const nums = sample.filter((r) => r[c] && parseYen(r[c]) !== null).length;
    if (amount < 0 && nums >= Math.ceil(sample.length * 0.6)) amount = c;
    else if (desc < 0 && nums < sample.length * 0.3) desc = c;
  }
  if (amount < 0) return null;
  return { date, desc, out: -1, in: -1, amount, kind: -1, cat: -1, pay: -1 };
}

/** 摘要からカテゴリを推測（見つからなければ null） */
export function guessCategory(desc: string, categories: Category[], kind: Kind): string | null {
  const t = nfkc(desc).toUpperCase();
  const ids = new Set(categories.filter((c) => c.kind === kind && !c.hidden).map((c) => c.id));
  for (const [id, re] of CAT_KEYWORDS) if (ids.has(id) && re.test(t)) return id;
  // カテゴリ名そのものが入っている
  for (const c of categories) if (c.kind === kind && !c.hidden && desc.includes(c.name)) return c.id;
  return null;
}

export type ImportRow = { date: string; amount: number; kind: Kind; memo: string; cat: string; pay: PayMethod; dup: boolean };
export type ImportResult = { rows: ImportRow[]; skipped: number; format: string };

const PAY_BY_LABEL = new Map(Object.entries(PAY_LABEL).map(([k, v]) => [v, k as PayMethod]));

/**
 * CSV の文字列を読み、取り込む行の候補を返す（まだ家計簿には入れない）。
 * pay: 支払方法の既定（カードの明細なら card、銀行なら bank）。
 */
export function readStatement(text: string, book: Book, defaultPay: PayMethod = 'bank'): ImportResult {
  const table = parseCsv(text);
  let headAt = -1;
  let cols: Cols | null = null;
  for (let i = 0; i < Math.min(table.length, 15); i++) {
    cols = findCols(table[i]);
    if (cols) {
      headAt = i;
      break;
    }
  }
  let format = '見出しつき';
  if (!cols) {
    cols = guessCols(table);
    format = '見出しなし（自動判定）';
  }
  if (!cols) return { rows: [], skipped: table.length, format: '読めない形式' };
  const fallbackOther = (kind: Kind) => (kind === 'expense' ? (book.categories.find((c) => c.id === 'other') ?? book.categories.find((c) => c.kind === 'expense'))!.id : (book.categories.find((c) => c.id === 'otherin') ?? book.categories.find((c) => c.kind === 'income'))!.id);
  const byName = new Map(book.categories.map((c) => [`${c.kind}|${c.name}`, c.id]));
  const rows: ImportRow[] = [];
  let skipped = 0;
  const body = table.slice(headAt + 1);
  // 金額が 1 列だけで、マイナスの値があるとき: マイナスは支出・プラスは収入（銀行の明細に多い）。無ければすべて支出（カードの明細）
  const amountCol = cols.amount;
  const signed = amountCol >= 0 && body.some((r) => (parseYen(r[amountCol] ?? '') ?? 0) < 0);
  for (const r of body) {
    const date = parseDate(r[cols.date] ?? '');
    if (!date) {
      skipped++;
      continue;
    }
    let kind: Kind = 'expense';
    let amount: number | null = null;
    const outV = cols.out >= 0 ? parseYen(r[cols.out] ?? '') : null;
    const inV = cols.in >= 0 ? parseYen(r[cols.in] ?? '') : null;
    if (outV) {
      amount = Math.abs(outV);
      kind = outV < 0 ? 'income' : 'expense';
    } else if (inV) {
      amount = Math.abs(inV);
      kind = inV < 0 ? 'expense' : 'income';
    } else if (cols.amount >= 0) {
      const v = parseYen(r[cols.amount] ?? '');
      if (v) {
        amount = Math.abs(v);
        // 種類の列があればそれに従う
        kind = cols.kind >= 0 ? (/収入|入金/.test(r[cols.kind] ?? '') ? 'income' : 'expense') : signed && v > 0 ? 'income' : 'expense';
      }
    }
    if (!amount || amount <= 0 || amount >= 100_000_000) {
      skipped++;
      continue;
    }
    const memo = (cols.desc >= 0 ? (r[cols.desc] ?? '') : '').slice(0, 60);
    const catName = cols.cat >= 0 ? (r[cols.cat] ?? '') : '';
    const cat = byName.get(`${kind}|${catName}`) ?? guessCategory(memo, book.categories, kind) ?? fallbackOther(kind);
    const pay = (cols.pay >= 0 ? PAY_BY_LABEL.get(r[cols.pay] ?? '') : undefined) ?? (kind === 'income' ? 'bank' : defaultPay);
    rows.push({ date, amount, kind, memo, cat, pay, dup: false });
  }
  markDuplicates(rows, book.entries);
  return { rows, skipped, format };
}

/** すでにある記録と、日付・金額・種類が同じ行に重複の印をつける（同じ日の同じ金額が 2 件なら 2 件まで） */
export function markDuplicates(rows: ImportRow[], entries: Entry[]): void {
  const count = new Map<string, number>();
  for (const e of entries) {
    const k = `${e.date}|${e.amount}|${e.kind}`;
    count.set(k, (count.get(k) ?? 0) + 1);
  }
  for (const r of rows) {
    const k = `${r.date}|${r.amount}|${r.kind}`;
    const n = count.get(k) ?? 0;
    if (n > 0) {
      r.dup = true;
      count.set(k, n - 1);
    }
  }
}

const cell = (v: string | number) => {
  const s = String(v);
  return /[",\n\r]/.test(s) || /^[=+\-@]/.test(s) ? `"${(/^[=+\-@]/.test(s) ? "'" : '') + s.replace(/"/g, '""')}"` : s;
};

/** 書き出し（Excel で文字化けしないよう BOM つき UTF-8 にするのは呼ぶ側） */
export function toCsv(book: Book, from?: string, to?: string): string {
  const cats = new Map(book.categories.map((c) => [c.id, c.name]));
  const cards = new Map(book.cards.map((c) => [c.id, c.name]));
  const head = ['日付', '種類', 'カテゴリ', '金額', '支払方法', 'カード', 'メモ'];
  const list = book.entries.filter((e) => (!from || e.date >= from) && (!to || e.date <= to)).sort((a, b) => a.date.localeCompare(b.date) || a.at - b.at);
  const lines = list.map((e) => [e.date.replace(/-/g, '/'), e.kind === 'income' ? '収入' : '支出', cats.get(e.cat) ?? '', e.amount, PAY_LABEL[e.pay], e.cardId ? (cards.get(e.cardId) ?? '') : '', e.memo].map(cell).join(','));
  return [head.join(','), ...lines].join('\r\n') + '\r\n';
}
