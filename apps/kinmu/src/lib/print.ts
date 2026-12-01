/**
 * 印刷レイアウト（mm）。用紙（A4・A3 の横）から、列の幅・行の高さ・文字の大きさを決める。
 * DOM に触れない計算だけ（単体テストで寸法を確かめる）。
 */
export type Paper = 'A4' | 'A3';

export const PAPER_MM: Record<Paper, { w: number; h: number }> = {
  A4: { w: 297, h: 210 },
  A3: { w: 420, h: 297 },
};

export const PRINT_MARGIN_MM = 8;

export type PrintLayout = {
  paper: Paper;
  /** 印刷できる範囲（用紙 − 余白） */
  contentW: number;
  contentH: number;
  nameW: number;
  dayW: number;
  sumW: number;
  sumCols: number;
  headH: number;
  rowH: number;
  footRowH: number;
  /** 文字の大きさ（pt） */
  cellPt: number;
  namePt: number;
  headPt: number;
  titlePt: number;
};

export function printLayout(o: { paper: Paper; days: number; members: number; footRows: number; summary: boolean; note: boolean }): PrintLayout {
  const { w, h } = PAPER_MM[o.paper];
  const contentW = w - PRINT_MARGIN_MM * 2;
  const contentH = h - PRINT_MARGIN_MM * 2;
  const big = o.paper === 'A3';
  const nameW = big ? 34 : 26;
  const sumCols = o.summary ? 3 : 0;
  const sumW = big ? 13 : 10;
  const dayW = (contentW - nameW - sumW * sumCols) / Math.max(1, o.days);
  // 縦: タイトル 10mm、見出し 2 段、凡例とメモ、残りを行に割り当てる（行は 5〜11mm）
  const titleH = big ? 13 : 10;
  const headH = big ? 12 : 9;
  const legendH = big ? 8 : 6;
  const noteH = o.note ? (big ? 12 : 9) : 0;
  const footRowH = big ? 6 : 4.6;
  const avail = contentH - titleH - headH - legendH - noteH - footRowH * o.footRows - 2;
  const rowH = Math.max(5, Math.min(big ? 11 : 9, avail / Math.max(1, o.members)));
  const cellPt = Math.max(6, Math.min(big ? 13 : 10, dayW * 1.6, rowH * 1.5));
  return {
    paper: o.paper,
    contentW,
    contentH,
    nameW,
    dayW,
    sumW,
    sumCols,
    headH,
    rowH,
    footRowH,
    cellPt: Math.round(cellPt * 10) / 10,
    namePt: big ? 11 : 8.5,
    headPt: big ? 9 : 7,
    titlePt: big ? 18 : 14,
  };
}

/** 1 ページに収まるメンバー数の目安（これを超えると行が最小の高さになり、次のページに続く） */
export const rowsPerPage = (l: PrintLayout, footRows: number, note: boolean) =>
  Math.floor((l.contentH - (l.paper === 'A3' ? 13 : 10) - l.headH - (l.paper === 'A3' ? 8 : 6) - (note ? 9 : 0) - l.footRowH * footRows) / 5);

/** @page の CSS（用紙と余白） */
export const pageCss = (paper: Paper) => `@page{size:${paper} landscape;margin:${PRINT_MARGIN_MM}mm}`;
