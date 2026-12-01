/**
 * 一括作成の CSV の読み込み。
 * - RFC 4180 の引用符（"…"、"" はエスケープ）、CRLF/LF、先頭の BOM に対応
 * - 区切りはカンマ・タブ・セミコロンを自動判定
 * - 1 列目: QR に入れる内容、2 列目: ラベル（下に印字する文字）、3 列目: ファイル名（任意）
 * - 見出し行（「内容」「URL」「label」など）があれば自動で読み飛ばし、列名で対応づける
 */

export type BatchItem = { content: string; label: string; file: string; line: number };

export function detectDelimiter(text: string): string {
  const first = text.split(/\r?\n/).find((l) => l.trim()) ?? '';
  const count = (ch: string) => {
    let n = 0;
    let q = false;
    for (const c of first) {
      if (c === '"') q = !q;
      else if (!q && c === ch) n += 1;
    }
    return n;
  };
  const tabs = count('\t');
  const commas = count(',');
  const semis = count(';');
  if (tabs > 0 && tabs >= commas) return '\t';
  if (commas > 0) return ',';
  if (semis > 0) return ';';
  return ',';
}

export function parseCsv(text: string, delimiter?: string): string[][] {
  const src = text.replace(/^﻿/, '');
  const d = delimiter ?? detectDelimiter(src);
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  let i = 0;
  while (i < src.length) {
    const c = src[i];
    if (q) {
      if (c === '"') {
        if (src[i + 1] === '"') {
          cell += '"';
          i += 2;
          continue;
        }
        q = false;
        i += 1;
        continue;
      }
      cell += c;
      i += 1;
      continue;
    }
    if (c === '"' && cell === '') {
      q = true;
      i += 1;
      continue;
    }
    if (c === d) {
      row.push(cell);
      cell = '';
      i += 1;
      continue;
    }
    if (c === '\r' || c === '\n') {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      i += c === '\r' && src[i + 1] === '\n' ? 2 : 1;
      continue;
    }
    cell += c;
    i += 1;
  }
  if (cell !== '' || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

const CONTENT_HEADERS = /^(内容|中身|データ|url|ｕｒｌ|リンク|テキスト|content|data|text|link|qr)$/i;
const LABEL_HEADERS = /^(ラベル|見出し|名前|名称|表示名|タイトル|label|name|title|caption)$/i;
const FILE_HEADERS = /^(ファイル名|ファイル|file|filename)$/i;

export const MAX_BATCH = 500;

export function parseBatch(text: string): { items: BatchItem[]; header: boolean; skipped: number; truncated: boolean } {
  const rows = parseCsv(text);
  let header = false;
  let ci = 0;
  let li = 1;
  let fi = 2;
  const first = rows.find((r) => r.some((c) => c.trim()));
  if (first) {
    const cells = first.map((c) => c.trim());
    const c = cells.findIndex((x) => CONTENT_HEADERS.test(x));
    const l = cells.findIndex((x) => LABEL_HEADERS.test(x));
    const f = cells.findIndex((x) => FILE_HEADERS.test(x));
    if (c >= 0 || (l >= 0 && f >= 0)) {
      header = true;
      ci = c >= 0 ? c : 0;
      li = l >= 0 ? l : -1;
      fi = f >= 0 ? f : -1;
    }
  }
  const items: BatchItem[] = [];
  let skipped = 0;
  let seenHeader = false;
  rows.forEach((r, idx) => {
    if (!r.some((c) => c.trim())) return;
    if (header && !seenHeader) {
      seenHeader = true;
      return;
    }
    const content = (r[ci] ?? '').trim();
    if (!content) {
      skipped += 1;
      return;
    }
    items.push({ content, label: li >= 0 ? (r[li] ?? '').trim() : '', file: fi >= 0 ? (r[fi] ?? '').trim() : '', line: idx + 1 });
  });
  const truncated = items.length > MAX_BATCH;
  return { items: items.slice(0, MAX_BATCH), header, skipped, truncated };
}

export const SAMPLE_CSV = `内容,ラベル,ファイル名
https://example.com/menu,メニュー,menu
https://example.com/reserve,ご予約はこちら,reserve
"WIFI:T:WPA;S:Guest;P:welcome123;;",Wi-Fi（ゲスト用）,wifi
テーブル 1 番,テーブル 1,table-01`;
