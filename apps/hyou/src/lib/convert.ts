/**
 * 表 ⇔ ほかの形式（JSON・Markdown・HTML・SQL）。書き出しはすべて文字列。Excel・CSV は xlsx.ts・csv.ts。
 */
import { stringifyCsv, type StringifyOptions } from './csv.ts';
import { fromMatrix, toNumber, uniqueHeaders, type Table } from './table.ts';

// ---- JSON ----

export type JsonShape = 'objects' | 'arrays';
export type JsonOptions = { shape?: JsonShape; indent?: number; types?: boolean };

/** 「数・真偽・空」を JSON の型に（types: true のとき）。先頭の 0 や 16 桁以上は文字のまま */
export function jsonValue(s: string, types: boolean): unknown {
  if (!types) return s;
  if (s === '') return null;
  if (s === 'true' || s === 'TRUE') return true;
  if (s === 'false' || s === 'FALSE') return false;
  if (/^-?(0|[1-9]\d{0,14})(\.\d+)?$/.test(s)) return Number(s);
  return s;
}

export function toJson(t: Table, opt: JsonOptions = {}): string {
  const types = opt.types ?? false;
  const indent = opt.indent ?? 2;
  const data =
    (opt.shape ?? 'objects') === 'objects'
      ? t.rows.map((r) => Object.fromEntries(t.headers.map((h, i) => [h, jsonValue(r[i] ?? '', types)])))
      : [t.headers, ...t.rows.map((r) => r.map((v) => jsonValue(v, types)))];
  return JSON.stringify(data, null, indent || undefined) + '\n';
}

const cell = (v: unknown): string => {
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
};

/** 入れ子のオブジェクトは「親.子」の列にする */
function flatten(obj: Record<string, unknown>, prefix = '', out: Record<string, unknown> = {}): Record<string, unknown> {
  for (const [k, v] of Object.entries(obj)) {
    const key = prefix ? `${prefix}.${k}` : k;
    if (v && typeof v === 'object' && !Array.isArray(v) && Object.keys(v).length) flatten(v as Record<string, unknown>, key, out);
    else out[key] = v;
  }
  return out;
}

/** JSON（オブジェクトの配列・配列の配列・{ "data": [...] } の形）から表を作る */
export function fromJson(text: string): Table {
  let data: unknown;
  try {
    data = JSON.parse(text.replace(/^﻿/, ''));
  } catch (e) {
    // JSON Lines（1 行に 1 つ）も読む
    const lines = text.split(/\r?\n/).filter((l) => l.trim());
    try {
      data = lines.map((l) => JSON.parse(l));
    } catch {
      throw new Error(`JSON として読めませんでした（${(e as Error).message}）`);
    }
  }
  if (data && typeof data === 'object' && !Array.isArray(data)) {
    const arr = Object.values(data as Record<string, unknown>).find((v) => Array.isArray(v));
    data = arr ?? [data];
  }
  if (!Array.isArray(data)) throw new Error('JSON の中に表にできる配列がありません');
  if (data.length === 0) return { headers: [], rows: [] };
  if (data.every((r) => Array.isArray(r))) return fromMatrix((data as unknown[][]).map((r) => r.map(cell)), true);
  const objs: Record<string, unknown>[] = data.map((r) => (r && typeof r === 'object' && !Array.isArray(r) ? flatten(r as Record<string, unknown>) : { 値: r }));
  const keys: string[] = [];
  const seen = new Set<string>();
  for (const o of objs) for (const k of Object.keys(o)) if (!seen.has(k)) (seen.add(k), keys.push(k));
  return { headers: uniqueHeaders(keys), rows: objs.map((o) => keys.map((k) => cell(o[k]))) };
}

// ---- Markdown ----

export type Align = 'none' | 'left' | 'right' | 'center' | 'auto';
export function toMarkdown(t: Table, opt: { align?: Align; pad?: boolean } = {}): string {
  const esc = (s: string) => s.replace(/\|/g, '\\|').replace(/\r?\n/g, '<br>');
  const head = t.headers.map(esc);
  const body = t.rows.map((r) => t.headers.map((_, i) => esc(r[i] ?? '')));
  const align = opt.align ?? 'auto';
  const aligns = t.headers.map((_, i) => {
    if (align !== 'auto') return align;
    const vals = t.rows.map((r) => r[i] ?? '').filter((v) => v !== '');
    return vals.length && vals.every((v) => toNumber(v) !== null) ? 'right' : 'none';
  });
  const w = (s: string) => {
    let n = 0;
    for (const ch of s) n += /[\u0000-ÿ｡-ﾟ]/.test(ch) ? 1 : 2;
    return n;
  };
  const widths = head.map((h, i) => Math.max(3, w(h), ...body.map((r) => w(r[i]))));
  const padTo = (s: string, i: number) => (opt.pad === false ? s : aligns[i] === 'right' ? ' '.repeat(widths[i] - w(s)) + s : s + ' '.repeat(widths[i] - w(s)));
  const sep = aligns.map((a, i) => {
    const n = opt.pad === false ? 3 : widths[i];
    if (a === 'left') return ':' + '-'.repeat(n - 1);
    if (a === 'right') return '-'.repeat(n - 1) + ':';
    if (a === 'center') return ':' + '-'.repeat(n - 2) + ':';
    return '-'.repeat(n);
  });
  const line = (cells: string[]) => `| ${cells.join(' | ')} |`;
  return [line(head.map(padTo)), line(sep), ...body.map((r) => line(r.map(padTo)))].join('\n') + '\n';
}

/** Markdown の表を読む（貼り付けで使う） */
export function fromMarkdown(text: string): Table | null {
  const lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
  if (lines.length < 2 || !lines.every((l) => l.startsWith('|'))) return null;
  if (!/^\|?\s*:?-{1,}:?\s*(\|\s*:?-{1,}:?\s*)*\|?$/.test(lines[1])) return null;
  const split = (l: string) =>
    l
      .replace(/^\|/, '')
      .replace(/\|$/, '')
      .split(/(?<!\\)\|/)
      .map((c) => c.trim().replace(/\\\|/g, '|').replace(/<br\s*\/?>/gi, '\n'));
  return fromMatrix([split(lines[0]), ...lines.slice(2).map(split)], true);
}

// ---- HTML ----

const escHtml = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export function toHtml(t: Table, opt: { caption?: string; thead?: boolean } = {}): string {
  const td = (s: string) => escHtml(s).replace(/\r?\n/g, '<br>');
  const lines = ['<table>'];
  if (opt.caption) lines.push(`  <caption>${td(opt.caption)}</caption>`);
  if (opt.thead !== false) lines.push('  <thead>', `    <tr>${t.headers.map((h) => `<th scope="col">${td(h)}</th>`).join('')}</tr>`, '  </thead>');
  lines.push('  <tbody>');
  for (const r of t.rows) lines.push(`    <tr>${t.headers.map((_, i) => `<td>${td(r[i] ?? '')}</td>`).join('')}</tr>`);
  lines.push('  </tbody>', '</table>');
  return lines.join('\n') + '\n';
}

/** 貼り付けられた HTML の表（Excel・Web ページからのコピー）を読む。DOMParser があるときだけ */
export function fromHtml(html: string): Table | null {
  if (typeof DOMParser === 'undefined') return null;
  const doc = new DOMParser().parseFromString(html, 'text/html');
  const table = doc.querySelector('table');
  if (!table) return null;
  const rows: string[][] = [];
  table.querySelectorAll('tr').forEach((tr) => {
    const r: string[] = [];
    tr.querySelectorAll('th,td').forEach((c) => {
      const text = (c as HTMLElement).innerText ?? c.textContent ?? '';
      r.push(text.replace(/ /g, ' ').trim());
      const span = Number(c.getAttribute('colspan') ?? 1);
      for (let k = 1; k < span && k < 50; k++) r.push('');
    });
    rows.push(r);
  });
  return rows.length ? fromMatrix(rows, true) : null;
}

// ---- SQL ----

export type SqlDialect = 'standard' | 'mysql' | 'postgres' | 'sqlite' | 'sqlserver';
export type SqlOptions = {
  table?: string;
  dialect?: SqlDialect;
  /** 1 つの INSERT にまとめる行数（1 なら 1 行ずつ） */
  batch?: number;
  /** 空のセルを NULL にする */
  emptyNull?: boolean;
  /** 数に見えるセルを引用符なしで書く */
  numbers?: boolean;
  /** CREATE TABLE も付ける */
  create?: boolean;
};

export function quoteIdent(name: string, d: SqlDialect): string {
  if (d === 'mysql') return '`' + name.replace(/`/g, '``') + '`';
  if (d === 'sqlserver') return '[' + name.replace(/]/g, ']]') + ']';
  return '"' + name.replace(/"/g, '""') + '"';
}

export function toSql(t: Table, opt: SqlOptions = {}): string {
  const d = opt.dialect ?? 'standard';
  const name = quoteIdent(opt.table?.trim() || 'my_table', d);
  const batch = Math.max(1, Math.min(opt.batch ?? 1, 1000));
  const numbers = opt.numbers ?? true;
  const cols = t.headers.map((h) => quoteIdent(h, d)).join(', ');
  const numCol = t.headers.map((_, i) => numbers && t.rows.length > 0 && t.rows.every((r) => (r[i] ?? '') === '' || /^-?(0|[1-9]\d{0,14})(\.\d+)?$/.test(r[i])));
  const lit = (v: string, i: number) => {
    if (v === '' && opt.emptyNull !== false) return 'NULL';
    if (numCol[i] && v !== '') return v;
    const s = v.replace(/'/g, "''");
    return d === 'mysql' ? `'${s.replace(/\\/g, '\\\\')}'` : d === 'sqlserver' ? `N'${s}'` : `'${s}'`;
  };
  const out: string[] = [];
  if (opt.create) {
    const defs = t.headers.map((h, i) => `  ${quoteIdent(h, d)} ${numCol[i] ? (t.rows.some((r) => (r[i] ?? '').includes('.')) ? 'NUMERIC' : 'INTEGER') : d === 'sqlserver' ? 'NVARCHAR(MAX)' : 'TEXT'}`);
    out.push(`CREATE TABLE ${name} (\n${defs.join(',\n')}\n);`);
  }
  for (let i = 0; i < t.rows.length; i += batch) {
    const chunk = t.rows.slice(i, i + batch).map((r) => `(${t.headers.map((_, k) => lit(r[k] ?? '', k)).join(', ')})`);
    out.push(chunk.length === 1 ? `INSERT INTO ${name} (${cols}) VALUES ${chunk[0]};` : `INSERT INTO ${name} (${cols}) VALUES\n  ${chunk.join(',\n  ')};`);
  }
  return out.join('\n') + '\n';
}

// ---- CSV・TSV（書き出しのまとめ） ----

export function toDelimited(t: Table, opt: StringifyOptions & { header?: boolean } = {}): string {
  return stringifyCsv(opt.header === false ? t.rows : [t.headers, ...t.rows], opt);
}
