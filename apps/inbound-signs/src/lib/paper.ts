export type Paper = 'A4' | 'A5';
export type Orientation = 'portrait' | 'landscape';

export const PAGE_MARGIN_MM = 12;

const SIZES: Record<Paper, [number, number]> = { A4: [210, 297], A5: [148, 210] };

/** 余白を除いた印字可能領域（mm）。ページ送りの誤差で 2 枚目に溢れないよう 1mm 小さくする。 */
export function printableArea(paper: Paper, orient: Orientation): { w: number; h: number } {
  const [pw, ph] = SIZES[paper];
  const [w, h] = orient === 'portrait' ? [pw, ph] : [ph, pw];
  return { w: w - PAGE_MARGIN_MM * 2, h: h - PAGE_MARGIN_MM * 2 - 1 };
}

/** <style id="page-size"> を差し替えて印刷の用紙サイズを切り替える */
export function setPageSize(paper: Paper, orient: Orientation): void {
  const el = document.getElementById('page-size');
  if (el) el.textContent = `@page { size: ${paper} ${orient}; margin: ${PAGE_MARGIN_MM}mm; }`;
}

/** 画面上のプレビューを幅 maxPx に収める倍率 */
export function previewZoom(widthMm: number, maxPx: number): number {
  return Math.min(1, maxPx / (widthMm * 3.7795));
}
