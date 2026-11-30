// 一括印刷と面付けのページ割り（純粋関数）
import { PAGE_MARGIN_MM } from './paper';

export type PerSheet = 1 | 2 | 4;
export type ImposeMode = 'sequence' | 'repeat';

/**
 * ページごとの掲示物 ID の配列を返す。
 * - sequence: 選んだ掲示物を順に詰める（5 枚を 2 面 → 3 ページ、最後は 1 枚）
 * - repeat: 1 つの掲示物を 1 ページに perSheet 個並べる（掲示物ごとに 1 ページ）
 */
export function layoutPages(docIds: string[], perSheet: PerSheet, mode: ImposeMode = 'sequence'): string[][] {
  if (docIds.length === 0) return [];
  if (mode === 'repeat') return docIds.map((id) => Array.from({ length: perSheet }, () => id));
  const pages: string[][] = [];
  for (let i = 0; i < docIds.length; i += perSheet) pages.push(docIds.slice(i, i + perSheet));
  return pages;
}

export interface CellLayout {
  pageOrientation: 'portrait' | 'landscape';
  cols: number;
  rows: number;
  cellW: number; // mm（切り取り用の余白を除いた掲示物 1 面の大きさ）
  cellH: number;
}

export const CUT_GAP_MM = 8; // 面と面の間（切り取り線の両側の余白）

/** 面付け（A4 用紙のみ）: 2 面は A4 横に A5 相当 × 2、4 面は A4 縦に A6 相当 × 4 */
export function cellLayout(perSheet: 2 | 4): CellLayout {
  const m = PAGE_MARGIN_MM * 2;
  if (perSheet === 2) {
    const w = 297 - m;
    const h = 210 - m - 1;
    return { pageOrientation: 'landscape', cols: 2, rows: 1, cellW: (w - CUT_GAP_MM) / 2, cellH: h };
  }
  const w = 210 - m;
  const h = 297 - m - 1;
  return { pageOrientation: 'portrait', cols: 2, rows: 2, cellW: (w - CUT_GAP_MM) / 2, cellH: (h - CUT_GAP_MM) / 2 };
}
