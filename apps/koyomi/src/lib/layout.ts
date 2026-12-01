/**
 * 印刷レイアウト（寸法は mm）。設定から用紙の大きさ・ページの並び・各月の週の行を決める。
 * DOM に触れない計算だけ（tests/layout.test.ts で寸法とページ数を確かめる）。
 */
import { daysInMonth, toSerial, weekday } from './date.ts';

export type LayoutKind = 'year' | 'month' | 'two' | 'three' | 'week' | 'desk' | 'refill';
export type Paper = 'A4' | 'A3' | 'B5' | 'B4' | 'A5' | 'hagaki' | 'L' | 'bible' | 'M5';
export type Orient = 'portrait' | 'landscape';

/** 用紙の大きさ（縦向き、mm） */
export const PAPER_MM: Record<Paper, { w: number; h: number; label: string }> = {
  A4: { w: 210, h: 297, label: 'A4' },
  A3: { w: 297, h: 420, label: 'A3' },
  B5: { w: 182, h: 257, label: 'B5' },
  B4: { w: 257, h: 364, label: 'B4' },
  A5: { w: 148, h: 210, label: 'A5' },
  hagaki: { w: 100, h: 148, label: 'はがき' },
  L: { w: 89, h: 127, label: 'L判' },
  bible: { w: 95, h: 171, label: 'バイブル' },
  M5: { w: 62, h: 105, label: 'M5' },
};

export const LAYOUTS: { id: LayoutKind; label: string; desc: string; papers: Paper[]; orient: Orient }[] = [
  { id: 'year', label: '年間', desc: '1 枚に 12 か月', papers: ['A4', 'A3', 'B5', 'B4'], orient: 'portrait' },
  { id: 'month', label: '月間', desc: '1 か月 1 枚・書き込み欄', papers: ['A4', 'A3', 'B5', 'B4'], orient: 'landscape' },
  { id: 'two', label: '2 か月', desc: '1 枚に 2 か月', papers: ['A4', 'A3', 'B5', 'B4'], orient: 'portrait' },
  { id: 'three', label: '3 か月', desc: '1 枚に 3 か月', papers: ['A4', 'A3', 'B5', 'B4'], orient: 'portrait' },
  { id: 'week', label: '週間', desc: 'バーチカル（時間軸）', papers: ['A4', 'A5', 'B5'], orient: 'landscape' },
  { id: 'desk', label: '卓上', desc: 'はがき・L 判・A5', papers: ['hagaki', 'L', 'A5'], orient: 'landscape' },
  { id: 'refill', label: '手帳リフィル', desc: 'A5・バイブル・M5', papers: ['A5', 'bible', 'M5'], orient: 'portrait' },
];

export const layoutInfo = (k: LayoutKind) => LAYOUTS.find((l) => l.id === k)!;

/** 余白（mm） */
export function marginOf(paper: Paper): number {
  if (paper === 'A3' || paper === 'B4') return 12;
  if (paper === 'A4' || paper === 'B5') return 9;
  if (paper === 'A5') return 7;
  return 5;
}

export type PageSize = { w: number; h: number };

/** 印刷する紙の大きさ（向きを反映）。卓上の「折り目つき」は A4 縦に 2 面 */
export function sheetSize(o: { layout: LayoutKind; paper: Paper; orient: Orient; fold?: boolean }): PageSize {
  if (o.layout === 'desk' && o.fold) return { w: 210, h: 297 };
  const p = PAPER_MM[o.paper];
  const orient = o.layout === 'refill' ? 'portrait' : o.orient;
  return orient === 'landscape' ? { w: p.h, h: p.w } : { w: p.w, h: p.h };
}

/** 卓上の 1 面（カード）の大きさ（横向き、mm） */
export function deskCard(paper: Paper, orient: Orient): PageSize {
  const p = PAPER_MM[paper];
  return orient === 'landscape' ? { w: p.h, h: p.w } : { w: p.w, h: p.h };
}

export type YM = { y: number; m: number };

export function monthsFrom(start: YM, count: number): YM[] {
  const out: YM[] = [];
  for (let i = 0; i < count; i++) {
    const t = start.m - 1 + i;
    out.push({ y: start.y + Math.floor(t / 12), m: (t % 12) + 1 });
  }
  return out;
}

/** 月のカレンダーの行（各行 7 日の serial）。fixed6 なら 6 行にそろえる */
export function monthWeeks(y: number, m: number, weekStart: 0 | 1, fixed6 = false): number[][] {
  const first = toSerial(y, m, 1);
  const lead = (weekday(first) - weekStart + 7) % 7;
  const start = first - lead;
  const cells = lead + daysInMonth(y, m);
  const rows = fixed6 ? 6 : Math.ceil(cells / 7);
  return Array.from({ length: rows }, (_, r) => Array.from({ length: 7 }, (_, c) => start + r * 7 + c));
}

/** 年間の並び（列 × 行） */
export const yearGrid = (orient: Orient) => (orient === 'portrait' ? { cols: 3, rows: 4 } : { cols: 4, rows: 3 });

/** 2 か月・3 か月の並び（縦なら上下、横なら左右） */
export const multiGrid = (n: number, orient: Orient) => (orient === 'portrait' ? { cols: 1, rows: n } : { cols: n, rows: 1 });

export type PageSpec =
  | { kind: 'cover' }
  | { kind: 'year'; months: YM[] }
  | { kind: 'months'; months: YM[] }
  | { kind: 'week'; start: number }
  | { kind: 'desk'; months: YM[] }
  | { kind: 'refill'; month: YM };

export type PlanInput = {
  layout: LayoutKind;
  start: YM;
  count: number;
  weekStart: 0 | 1;
  cover: boolean;
  fold?: boolean;
};

/** 印刷するページの並び */
export function planPages(o: PlanInput): PageSpec[] {
  const pages: PageSpec[] = [];
  if (o.cover && o.layout !== 'week') pages.push({ kind: 'cover' });
  const months = monthsFrom(o.start, o.layout === 'year' ? 12 : o.count);
  const chunk = (n: number) => {
    for (let i = 0; i < months.length; i += n) pages.push({ kind: 'months', months: months.slice(i, i + n) });
  };
  switch (o.layout) {
    case 'year':
      pages.push({ kind: 'year', months });
      break;
    case 'month':
      chunk(1);
      break;
    case 'two':
      chunk(2);
      break;
    case 'three':
      chunk(3);
      break;
    case 'week': {
      const first = toSerial(months[0].y, months[0].m, 1);
      const lastYM = months[months.length - 1];
      const last = toSerial(lastYM.y, lastYM.m, daysInMonth(lastYM.y, lastYM.m));
      for (let s = first - ((weekday(first) - o.weekStart + 7) % 7); s <= last; s += 7) pages.push({ kind: 'week', start: s });
      break;
    }
    case 'desk':
      if (o.fold) for (let i = 0; i < months.length; i += 2) pages.push({ kind: 'desk', months: months.slice(i, i + 2) });
      else for (const m of months) pages.push({ kind: 'desk', months: [m] });
      break;
    case 'refill':
      for (const m of months) pages.push({ kind: 'refill', month: m });
      break;
  }
  return pages;
}

/**
 * 手帳リフィルの穴の位置（用紙の上端から穴の中心まで、mm）。市販のバインダーの一般的な目安。
 * 穴の間隔はどれも 19 mm。お使いのパンチ・バインダーで確かめてから切ってください。
 */
export const HOLES: Partial<Record<Paper, number[]>> = {
  A5: [33, 52, 71, 139, 158, 177],
  bible: [26.5, 45.5, 64.5, 106.5, 125.5, 144.5],
  M5: [14.5, 33.5, 52.5, 71.5, 90.5],
};
/** 穴の中心の、綴じ側の端からの距離（mm） */
export const HOLE_X = 6;
/** 穴を避けるための綴じ側の余白（mm） */
export const BINDING_MM = 12;

/** 文字の大きさの倍率 */
export const FONT_SCALE = { s: 0.85, m: 1, l: 1.2 } as const;
export type FontSize = keyof typeof FONT_SCALE;

/** @page の CSS */
export const pageCss = (s: PageSize) => `@page{size:${s.w}mm ${s.h}mm;margin:0}`;
