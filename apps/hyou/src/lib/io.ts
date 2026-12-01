/**
 * 読み込み（ファイル・貼り付け）と書き出し（形式ごとのバイト列・ファイル名）。DOM に触れない。
 */
import { decodeAuto, encodeSjis, utf8, type ReadEnc } from './charset.ts';
import { parseCsv, type Delim } from './csv.ts';
import { fromJson, fromMarkdown, toDelimited, toHtml, toJson, toMarkdown, toSql, type Align, type JsonShape, type SqlDialect } from './convert.ts';
import { fromMatrix, type Table } from './table.ts';
import { isXlsx, readXlsx, writeXlsx } from './xlsx.ts';

export type LoadOptions = { encoding?: ReadEnc | 'auto'; delimiter?: Delim | 'auto'; header?: boolean };
export type Loaded = { name: string; table: Table; info: string; warnings: string[] };

const base = (name: string) => name.replace(/\.[^.]+$/, '') || 'hyou';

/** ファイルを表にする。Excel はシートごとに 1 つずつ返す */
export function loadBytes(name: string, bytes: Uint8Array, opt: LoadOptions = {}): Loaded[] {
  const header = opt.header ?? true;
  const lower = name.toLowerCase();
  if (isXlsx(bytes) || /\.xlsx$|\.xlsm$/.test(lower)) {
    const sheets = readXlsx(bytes).filter((s) => s.rows.length > 0);
    if (!sheets.length) throw new Error('Excel ファイルに値の入ったシートがありません');
    return sheets.map((s) => ({ name: sheets.length > 1 ? `${base(name)}（${s.name}）` : base(name), table: fromMatrix(s.rows, header), info: `Excel・シート「${s.name}」`, warnings: [] }));
  }
  if (/\.xls$/.test(lower) && bytes[0] === 0xd0 && bytes[1] === 0xcf) throw new Error('古い Excel（.xls）は読めません。Excel で「名前を付けて保存」から .xlsx か CSV にしてください');
  const dec = decodeAuto(bytes, opt.encoding && opt.encoding !== 'auto' ? opt.encoding : undefined);
  const warnings: string[] = [];
  if (dec.lossy) warnings.push('文字コードの判別に自信がありません。文字化けしているときは「文字コード」を変えて読み直してください');
  const encLabel = `${dec.enc === 'utf-8' ? 'UTF-8' : dec.enc === 'shift_jis' ? 'Shift_JIS' : dec.enc.toUpperCase()}${dec.bom ? '（BOM 付き）' : ''}`;
  if (/\.(json|jsonl|ndjson)$/.test(lower)) return [{ name: base(name), table: fromJson(dec.text), info: `JSON・${encLabel}`, warnings }];
  const delimiter = opt.delimiter ?? (/\.tsv$|\.tab$/.test(lower) ? '\t' : 'auto');
  const r = parseCsv(dec.text, { delimiter });
  return [{ name: base(name), table: fromMatrix(r.rows, header), info: `${r.delimiter === '\t' ? 'TSV' : 'CSV'}・${encLabel}・区切り「${r.delimiter === '\t' ? 'タブ' : r.delimiter}」`, warnings: [...warnings, ...r.warnings] }];
}

/** 貼り付けた文字を表にする（Excel のコピーは TSV。Markdown の表・JSON も） */
export function loadText(text: string, opt: LoadOptions = {}): Loaded {
  const header = opt.header ?? true;
  const s = text.replace(/^﻿/, '');
  const trimmed = s.trim();
  if (!trimmed) throw new Error('貼り付けた内容が空です');
  const md = fromMarkdown(trimmed);
  if (md) return { name: '貼り付け', table: md, info: 'Markdown の表', warnings: [] };
  if (/^[[{]/.test(trimmed)) {
    try {
      return { name: '貼り付け', table: fromJson(trimmed), info: 'JSON', warnings: [] };
    } catch {
      /* CSV として読む */
    }
  }
  const r = parseCsv(s, { delimiter: opt.delimiter ?? 'auto' });
  return { name: '貼り付け', table: fromMatrix(r.rows, header), info: `貼り付け・区切り「${r.delimiter === '\t' ? 'タブ' : r.delimiter}」`, warnings: r.warnings };
}

export type Format = 'csv-bom' | 'csv' | 'csv-sjis' | 'tsv' | 'xlsx' | 'json' | 'md' | 'html' | 'sql';
export const FORMATS: { id: Format; label: string; short: string; ext: string; mime: string; text: boolean }[] = [
  { id: 'csv-bom', label: 'CSV（Excel 用・UTF-8 BOM 付き）', short: 'CSV（Excel 用）', ext: 'csv', mime: 'text/csv', text: true },
  { id: 'csv-sjis', label: 'CSV（Shift_JIS・古いシステム用）', short: 'CSV（Shift_JIS）', ext: 'csv', mime: 'text/csv', text: true },
  { id: 'csv', label: 'CSV（UTF-8・BOM なし）', short: 'CSV（UTF-8）', ext: 'csv', mime: 'text/csv', text: true },
  { id: 'tsv', label: 'TSV（タブ区切り）', short: 'TSV', ext: 'tsv', mime: 'text/tab-separated-values', text: true },
  { id: 'xlsx', label: 'Excel（.xlsx）', short: 'Excel', ext: 'xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', text: false },
  { id: 'json', label: 'JSON', short: 'JSON', ext: 'json', mime: 'application/json', text: true },
  { id: 'md', label: 'Markdown の表', short: 'Markdown', ext: 'md', mime: 'text/markdown', text: true },
  { id: 'html', label: 'HTML の表', short: 'HTML', ext: 'html', mime: 'text/html', text: true },
  { id: 'sql', label: 'SQL の INSERT 文', short: 'SQL', ext: 'sql', mime: 'application/sql', text: true },
];

export type ExportOptions = {
  header: boolean;
  eol: 'crlf' | 'lf';
  quoteAll: boolean;
  guardFormula: boolean;
  jsonShape: JsonShape;
  jsonTypes: boolean;
  mdAlign: Align;
  sqlTable: string;
  sqlDialect: SqlDialect;
  sqlBatch: number;
  sqlCreate: boolean;
  sqlEmptyNull: boolean;
  xlsxNumbers: boolean;
  sheetName: string;
};

export const DEFAULT_EXPORT: ExportOptions = {
  header: true,
  eol: 'crlf',
  quoteAll: false,
  guardFormula: false,
  jsonShape: 'objects',
  jsonTypes: true,
  mdAlign: 'auto',
  sqlTable: 'my_table',
  sqlDialect: 'standard',
  sqlBatch: 100,
  sqlCreate: false,
  sqlEmptyNull: true,
  xlsxNumbers: true,
  sheetName: 'Sheet1',
};

/** 書き出す文字（Excel 以外）。プレビューとコピーに使う */
export function exportText(t: Table, f: Format, o: ExportOptions): string {
  const eol = o.eol === 'crlf' ? '\r\n' : '\n';
  switch (f) {
    case 'csv-bom':
    case 'csv':
    case 'csv-sjis':
      return toDelimited(t, { delimiter: ',', eol, quoteAll: o.quoteAll, guardFormula: o.guardFormula, header: o.header });
    case 'tsv':
      return toDelimited(t, { delimiter: '\t', eol, quoteAll: o.quoteAll, guardFormula: o.guardFormula, header: o.header });
    case 'json':
      return toJson(t, { shape: o.jsonShape, types: o.jsonTypes });
    case 'md':
      return toMarkdown(t, { align: o.mdAlign });
    case 'html':
      return toHtml(t);
    case 'sql':
      return toSql(t, { table: o.sqlTable, dialect: o.sqlDialect, batch: o.sqlBatch, create: o.sqlCreate, emptyNull: o.sqlEmptyNull });
    case 'xlsx':
      return '';
  }
}

export type Exported = { bytes: Uint8Array; filename: string; mime: string; missing: string[] };

export function exportFile(t: Table, f: Format, o: ExportOptions, name: string): Exported {
  const meta = FORMATS.find((x) => x.id === f)!;
  const filename = `${(name || 'hyou').replace(/[\\/:*?"<>|]/g, '_')}.${meta.ext}`;
  if (f === 'xlsx') {
    const rows = o.header ? [t.headers, ...t.rows] : t.rows;
    return { bytes: writeXlsx([{ name: o.sheetName || 'Sheet1', rows }], { numbers: o.xlsxNumbers, headerStyle: o.header }), filename, mime: meta.mime, missing: [] };
  }
  const text = exportText(t, f, o);
  if (f === 'csv-sjis') {
    const r = encodeSjis(text);
    return { bytes: r.bytes, filename, mime: `${meta.mime};charset=shift_jis`, missing: r.missing };
  }
  return { bytes: utf8(text, f === 'csv-bom'), filename, mime: `${meta.mime};charset=utf-8`, missing: [] };
}
