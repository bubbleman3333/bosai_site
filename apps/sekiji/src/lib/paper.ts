/**
 * 紙の大きさと面付け（席札・エスコートカード）。すべて mm。
 * 席次表は A3・A4 の二つ折り（開いた大きさで印刷し、真ん中で折る）または 1 枚もの。
 */
import type { CardKind, PaperFormat } from './types.ts';

export type Size = { w: number; h: number };

export const A3L: Size = { w: 420, h: 297 };
export const A4L: Size = { w: 297, h: 210 };
export const A4P: Size = { w: 210, h: 297 };

export type FormatInfo = { label: string; paper: Size; folded: boolean; pageCss: string; finished: string };

export const FORMATS: Record<PaperFormat, FormatInfo> = {
  A3fold: { label: 'A3 二つ折り（仕上がり A4）', paper: A3L, folded: true, pageCss: 'A3 landscape', finished: 'A4（210×297mm）' },
  A4fold: { label: 'A4 二つ折り（仕上がり A5）', paper: A4L, folded: true, pageCss: 'A4 landscape', finished: 'A5（148×210mm）' },
  A3: { label: 'A3 横 1 枚', paper: A3L, folded: false, pageCss: 'A3 landscape', finished: 'A3（420×297mm）' },
  A4: { label: 'A4 横 1 枚', paper: A4L, folded: false, pageCss: 'A4 landscape', finished: 'A4（297×210mm）' },
};

export const MAP_PAPERS: Record<'A4L' | 'A4P' | 'A3L', { label: string; paper: Size; pageCss: string }> = {
  A4L: { label: 'A4 横', paper: A4L, pageCss: 'A4 landscape' },
  A4P: { label: 'A4 縦', paper: A4P, pageCss: 'A4 portrait' },
  A3L: { label: 'A3 横', paper: A3L, pageCss: 'A3 landscape' },
};

export type CardSpec = {
  label: string;
  /** 仕上がり（折ったあと）の大きさ */
  card: Size;
  /** 二つ折り（テント型）か */
  tent: boolean;
  cols: number;
  rows: number;
  /** 紙の左上から 1 面目の左上まで */
  marginX: number;
  marginY: number;
  gapX: number;
  gapY: number;
};

export const CARD_SPECS: Record<CardKind, CardSpec> = {
  // 名刺サイズ 10 面（A4・左右 14mm・上下 11mm・すき間なし）。市販の名刺用紙（91×55mm・10 面）に合わせた位置
  flat10: { label: '名刺サイズ 91×55mm・A4 10 面（平らなカード）', card: { w: 91, h: 55 }, tent: false, cols: 2, rows: 5, marginX: 14, marginY: 11, gapX: 0, gapY: 0 },
  // 二つ折り（テント型）: 開いて 91×110mm。A4 に 4 面
  tent4: { label: '二つ折り 91×55mm・A4 4 面（立てる席札）', card: { w: 91, h: 55 }, tent: true, cols: 2, rows: 2, marginX: 14, marginY: 38.5, gapX: 0, gapY: 0 },
  // 小さめの二つ折り: 開いて 90×90mm（仕上がり 90×45mm）。A4 に 6 面
  tent6: { label: '二つ折り 90×45mm・A4 6 面（小さめの席札）', card: { w: 90, h: 45 }, tent: true, cols: 2, rows: 3, marginX: 15, marginY: 13.5, gapX: 0, gapY: 0 },
};

export type Cell = { x: number; y: number; w: number; h: number; /** 折り目の y（紙の上から）。平らなカードは null */ fold: number | null };

/** 1 面の開いた大きさ */
export const openSize = (s: CardSpec): Size => ({ w: s.card.w, h: s.tent ? s.card.h * 2 : s.card.h });

/** 1 枚の A4（縦）に並べる各面の位置（mm、紙の左上が原点） */
export function impose(spec: CardSpec, offsetX = 0, offsetY = 0): Cell[] {
  const o = openSize(spec);
  const cells: Cell[] = [];
  for (let r = 0; r < spec.rows; r++)
    for (let c = 0; c < spec.cols; c++) {
      const x = spec.marginX + c * (o.w + spec.gapX) + offsetX;
      const y = spec.marginY + r * (o.h + spec.gapY) + offsetY;
      cells.push({ x: r2(x), y: r2(y), w: o.w, h: o.h, fold: spec.tent ? r2(y + spec.card.h) : null });
    }
  return cells;
}
const r2 = (n: number) => Math.round(n * 100) / 100;

export const perSheet = (spec: CardSpec) => spec.cols * spec.rows;

/** n 枚を何枚の紙に分けるか（ページごとの配列） */
export function paginate<T>(items: T[], per: number): T[][] {
  const out: T[][] = [];
  for (let i = 0; i < items.length; i += per) out.push(items.slice(i, i + per));
  return out.length ? out : [[]];
}

/** 面付けが紙（A4 縦）からはみ出していないか */
export function fitsA4(spec: CardSpec): boolean {
  const cells = impose(spec);
  return cells.every((c) => c.x >= 0 && c.y >= 0 && c.x + c.w <= A4P.w + 0.01 && c.y + c.h <= A4P.h + 0.01);
}
