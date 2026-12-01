/**
 * 原稿用紙（既定は 400 字詰め = 20 字 × 20 行、横書き）に書いたときの行数・枚数を近似する。
 *
 * ルール（学校の作文・小論文で一般的な書き方に合わせた近似）:
 * - 改行（段落）ごとに新しい行から書く。空行は 1 行の空白行として数える
 * - 「段落の頭を 1 字下げ」をオンにすると、空白・かぎ括弧で始まらない段落の先頭を 1 マス空ける
 * - 行頭禁則: 句読点（、。，．）と閉じ括弧（」』）など）が行頭に来るときは、前の行の最後のマスに一緒に書く（ぶら下げ）
 * - 行末禁則: 開き括弧（「『（ など）が行末のマスに来るときは、そのマスを空けて次の行に送る
 * - 半角英数字は 2 字で 1 マス（オプション）
 */

import { graphemes, normalizeNewlines } from './count.ts';

export type GenkouOptions = {
  cols: number;
  rows: number;
  /** 段落の頭を 1 字下げ */
  indent: boolean;
  /** 半角英数字は 2 字で 1 マス */
  halfPair: boolean;
};

export const DEFAULT_GENKOU: GenkouOptions = { cols: 20, rows: 20, indent: false, halfPair: true };

/** 行頭に来てはいけない（前の行にぶら下げる）文字 */
export const HANG_CHARS = new Set([...'、。，．,.」』）)】〕］]〉》｝}”’']);
/** 行末に来てはいけない文字 */
export const NO_END_CHARS = new Set([...'「『（(【〔［[〈《｛{“‘']);

export type Cell = string; // '' は空きマス

export type GenkouResult = {
  /** 各行のマス目（cols 個。ぶら下げた文字は最後のマスに 2 文字入る） */
  lines: Cell[][];
  /** 使った行数 */
  lineCount: number;
  /** 枚数（切り上げ） */
  pages: number;
  /** 枚数（小数。例: 2.35 枚） */
  pagesExact: number;
  /** 最後の 1 枚で使った行数 */
  lastPageLines: number;
  /** ぶら下げた回数 */
  hangs: number;
};

const isHalfAlnum = (g: string) => /^[A-Za-z0-9]$/.test(g);

export function layoutGenkou(input: string, opts: Partial<GenkouOptions> = {}): GenkouResult {
  const o = { ...DEFAULT_GENKOU, ...opts };
  const text = normalizeNewlines(input);
  const lines: Cell[][] = [];
  let hangs = 0;
  if (text === '') return { lines, lineCount: 0, pages: 0, pagesExact: 0, lastPageLines: 0, hangs };

  const newLine = (): Cell[] => {
    const l: Cell[] = [];
    lines.push(l);
    return l;
  };

  for (const para of text.split('\n')) {
    let cur = newLine();
    if (para === '') continue;
    const gs = graphemes(para);
    // 半角英数字を 2 字ずつまとめる
    const units: string[] = [];
    for (let i = 0; i < gs.length; i++) {
      if (o.halfPair && isHalfAlnum(gs[i]) && i + 1 < gs.length && isHalfAlnum(gs[i + 1])) {
        units.push(gs[i] + gs[i + 1]);
        i++;
      } else units.push(gs[i]);
    }
    if (o.indent && units.length > 0 && !/^[　 「『（(]/.test(units[0])) cur.push('');
    for (let i = 0; i < units.length; i++) {
      const u = units[i];
      if (cur.length >= o.cols) {
        if (HANG_CHARS.has(u)) {
          // 前の行の最後のマスにぶら下げる
          cur[cur.length - 1] += u;
          hangs++;
          continue;
        }
        cur = newLine();
      }
      if (NO_END_CHARS.has(u) && cur.length === o.cols - 1 && i + 1 < units.length) {
        cur.push('');
        cur = newLine();
      }
      cur.push(u);
    }
  }
  for (const l of lines) while (l.length < o.cols) l.push('');
  const lineCount = lines.length;
  const pages = Math.ceil(lineCount / o.rows);
  const lastPageLines = lineCount - (pages - 1) * o.rows;
  return { lines, lineCount, pages, pagesExact: lineCount / o.rows, lastPageLines, hangs };
}

/** 「2 枚と 7 行」「1 枚（ちょうど）」のような表示 */
export function describeGenkou(r: GenkouResult, rows: number): string {
  if (r.lineCount === 0) return '0 枚';
  const full = Math.floor(r.lineCount / rows);
  const rest = r.lineCount % rows;
  if (rest === 0) return `${full} 枚ちょうど`;
  if (full === 0) return `${rest} 行（1 枚目の途中）`;
  return `${full} 枚と ${rest} 行`;
}
