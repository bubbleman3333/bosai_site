/**
 * CSV / TSV / 貼り付けの読み込みと、CSV の書き出し。
 * Excel・スプレッドシートからコピーした表はタブ区切り。セルの中の改行は "…" で囲まれる。
 */
import { plain } from './markup.ts';

export type Delim = ',' | '\t' | ';';

/** 区切り文字を推測（最初の数行で、タブ → カンマ → セミコロン） */
export function detectDelim(text: string): Delim {
  const head = text.replace(/^﻿/, '').split(/\r?\n/).slice(0, 5).join('\n');
  // 引用符の中は数えない
  const outside = head.replace(/"(?:[^"]|"")*"/g, '');
  const tabs = (outside.match(/\t/g) ?? []).length;
  const commas = (outside.match(/,/g) ?? []).length;
  const semis = (outside.match(/;/g) ?? []).length;
  if (tabs > 0 && tabs >= commas / 3) return '\t';
  if (commas > 0) return ',';
  if (semis > 0) return ';';
  return '\t';
}

/** RFC 4180 系の読み込み（"" のエスケープ・引用符の中の改行と区切り文字・CRLF・BOM） */
export function parseDelimited(text: string, delim: Delim = detectDelim(text)): string[][] {
  const s = text.replace(/^﻿/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let q = false;
  let quotedCell = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"') {
        if (s[i + 1] === '"') {
          cell += '"';
          i++;
        } else q = false;
      } else cell += c;
      continue;
    }
    if (c === '"' && cell === '' && !quotedCell) {
      q = true;
      quotedCell = true;
    } else if (c === delim) {
      row.push(cell);
      cell = '';
      quotedCell = false;
    } else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = '';
      quotedCell = false;
    } else cell += c;
  }
  if (cell !== '' || row.length || quotedCell) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((x) => x.trim() !== ''));
}

export type Imported = { front: string; back: string; note: string; tags: string[] };

const HEAD = {
  front: /^(表|おもて|オモテ|問題|問い|質問|単語|用語|front|question|q|word|term)$/i,
  back: /^(裏|うら|ウラ|答え|解答|意味|訳|back|answer|a|meaning|definition)$/i,
  note: /^(メモ|補足|例文|解説|note|notes|memo|example)$/i,
  tags: /^(タグ|tags?|分類|カテゴリ)$/i,
};

/** 1 行目が見出しか（表・裏・答え・front・back など） */
export function isHeader(row: string[]): boolean {
  const cells = row.map((x) => x.trim());
  return cells.some((c) => HEAD.front.test(c)) && cells.some((c) => HEAD.back.test(c) || HEAD.note.test(c));
}

/** 行を表・裏・メモ・タグにする。見出しがあれば列の名前で、なければ 1〜4 列目の順 */
export function rowsToCards(rows: string[][], hasHeader = rows.length > 0 && isHeader(rows[0])): Imported[] {
  let idx = { front: 0, back: 1, note: 2, tags: 3 };
  let body = rows;
  if (hasHeader) {
    const h = rows[0].map((x) => x.trim());
    const find = (re: RegExp, def: number) => {
      const i = h.findIndex((x) => re.test(x));
      return i >= 0 ? i : def;
    };
    idx = { front: find(HEAD.front, 0), back: find(HEAD.back, 1), note: find(HEAD.note, -1), tags: find(HEAD.tags, -1) };
    body = rows.slice(1);
  }
  const get = (r: string[], i: number) => (i >= 0 && i < r.length ? r[i] : '').replace(/\r\n?/g, '\n').trim();
  return body
    .map((r) => ({
      front: get(r, idx.front),
      back: get(r, idx.back),
      note: get(r, idx.note),
      tags: splitTags(get(r, idx.tags)),
    }))
    .filter((c) => c.front !== '' || c.back !== '');
}

export const splitTags = (s: string) =>
  Array.from(
    new Set(
      s
        .split(/[\s,、，;；]+/)
        .map((x) => x.replace(/^#/, '').trim())
        .filter(Boolean),
    ),
  );

/** 貼り付け・ファイルの文字をそのままカードに */
export const importText = (text: string) => rowsToCards(parseDelimited(text));

/** Excel などで開いたとき数式として動かないように（=+-@ で始まるセル） */
export function csvCell(v: string): string {
  let s = v;
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
}

export type ExportRow = { front: string; back: string; note: string; tags: string[]; deck: string; due: string; interval: number };

/** CSV（BOM つき UTF-8、改行は CRLF）。読み戻せる見出しつき */
export function toCsv(rows: ExportRow[]): string {
  const head = ['表', '裏', 'メモ', 'タグ', 'デッキ', '次の復習日', '間隔（日）'];
  const lines = [head, ...rows.map((r) => [r.front, r.back, r.note, r.tags.join(' '), r.deck, r.due, String(r.interval)])];
  return '﻿' + lines.map((l) => l.map(csvCell).join(',')).join('\r\n') + '\r\n';
}

/** 重複の判定に使う形（記法を外し、空白・全角半角・大文字小文字をそろえる） */
export const dupKey = (front: string) => plain(front).normalize('NFKC').toLowerCase().replace(/\s+/g, '');

/** 同じ表のカードのまとまり（2 枚以上のものだけ） */
export function findDuplicates<T extends { front: string }>(cards: T[]): T[][] {
  const m = new Map<string, T[]>();
  for (const c of cards) {
    const k = dupKey(c.front);
    if (!k) continue;
    m.set(k, [...(m.get(k) ?? []), c]);
  }
  return [...m.values()].filter((g) => g.length > 1);
}
