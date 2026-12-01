/**
 * 用紙への面付け（座標はすべて mm、用紙の左上が原点）。DOM に触れない純粋な計算。
 */
import type { Paper } from './specs.ts';

export type Orientation = 'auto' | 'portrait' | 'landscape';

export type LayoutOpts = {
  /** 用紙の端からの余白（mm） */
  margin: number;
  /** 写真どうしの間隔（mm）。切り取りの余裕 */
  gap: number;
  orientation: Orientation;
  /** 下端にサイズ表記を入れる高さ（mm）。0 なら入れない */
  footer: number;
};

export const DEFAULT_LAYOUT: LayoutOpts = { margin: 3, gap: 2, orientation: 'auto', footer: 0 };

export type Cell = { x: number; y: number; w: number; h: number; key: string };

export type Sheet = {
  /** 向きを反映した用紙の幅・高さ（mm） */
  w: number;
  h: number;
  landscape: boolean;
  cells: Cell[];
  /** 入りきらなかった枚数 */
  overflow: number;
};

const EPS = 1e-6;

/** 1 方向に何枚並ぶか */
export function fitCount(space: number, size: number, gap: number): number {
  if (size <= 0) return 0;
  return Math.max(0, Math.floor((space + gap + EPS) / (size + gap)));
}

function grid(pw: number, ph: number, w: number, h: number, o: LayoutOpts, key: string, max?: number): Sheet {
  const cols = fitCount(pw - o.margin * 2, w, o.gap);
  const rows = fitCount(ph - o.margin * 2 - o.footer, h, o.gap);
  const total = cols * rows;
  const n = max === undefined ? total : Math.min(total, Math.max(0, Math.floor(max)));
  const usedCols = Math.min(cols, n);
  const usedRows = cols ? Math.ceil(n / cols) : 0;
  const bw = usedCols * w + Math.max(0, usedCols - 1) * o.gap;
  const bh = usedRows * h + Math.max(0, usedRows - 1) * o.gap;
  const x0 = (pw - bw) / 2;
  const y0 = (ph - o.footer - bh) / 2;
  const cells: Cell[] = [];
  for (let i = 0; i < n; i++) {
    const c = i % cols;
    const r = Math.floor(i / cols);
    cells.push({ x: round(x0 + c * (w + o.gap)), y: round(y0 + r * (h + o.gap)), w, h, key });
  }
  return { w: pw, h: ph, landscape: pw > ph, cells, overflow: max === undefined ? 0 : Math.max(0, Math.floor(max) - n) };
}

const round = (v: number) => Math.round(v * 1000) / 1000;

function orientations(paper: Paper, o: LayoutOpts): Array<[number, number]> {
  const portrait: [number, number] = [Math.min(paper.w, paper.h), Math.max(paper.w, paper.h)];
  const land: [number, number] = [portrait[1], portrait[0]];
  if (o.orientation === 'portrait') return [portrait];
  if (o.orientation === 'landscape') return [land];
  return [portrait, land];
}

/** 同じ大きさの写真を並べられるだけ（max があればその枚数まで）並べる。auto は多く入る向き（同数なら縦） */
export function gridLayout(paper: Paper, w: number, h: number, o: LayoutOpts = DEFAULT_LAYOUT, key = 'main', max?: number): Sheet {
  let best: Sheet | null = null;
  for (const [pw, ph] of orientations(paper, o)) {
    const s = grid(pw, ph, w, h, o, key, max);
    if (!best || s.cells.length > best.cells.length) best = s;
  }
  return best!;
}

export type Item = { key: string; w: number; h: number; count: number };

function shelf(pw: number, ph: number, items: Item[], o: LayoutOpts): Sheet {
  // 背の高い順に棚へ詰める（同じ高さは入力の順）
  const list = items
    .flatMap((it, idx) => Array.from({ length: Math.max(0, Math.floor(it.count)) }, () => ({ ...it, idx })))
    .sort((a, b) => b.h - a.h || a.idx - b.idx);
  const innerW = pw - o.margin * 2;
  const innerH = ph - o.margin * 2 - o.footer;
  const cells: Cell[] = [];
  let overflow = 0;
  let x = 0;
  let y = 0;
  let rowH = 0;
  for (const it of list) {
    if (it.w > innerW + EPS || it.h > innerH + EPS) {
      overflow++;
      continue;
    }
    if (x > 0 && x + it.w > innerW + EPS) {
      y += rowH + o.gap;
      x = 0;
      rowH = 0;
    }
    if (y + it.h > innerH + EPS) {
      overflow++;
      continue;
    }
    cells.push({ x, y, w: it.w, h: it.h, key: it.key });
    x += it.w + o.gap;
    rowH = Math.max(rowH, it.h);
  }
  // 全体を用紙の中央へ
  const bw = cells.reduce((m, c) => Math.max(m, c.x + c.w), 0);
  const bh = cells.reduce((m, c) => Math.max(m, c.y + c.h), 0);
  const dx = (pw - bw) / 2;
  const dy = (ph - o.footer - bh) / 2;
  return { w: pw, h: ph, landscape: pw > ph, cells: cells.map((c) => ({ ...c, x: round(c.x + dx), y: round(c.y + dy) })), overflow };
}

/** 異なる大きさの写真を混ぜて並べる。auto は入りきらない枚数が少ない向き */
export function mixedLayout(paper: Paper, items: Item[], o: LayoutOpts = DEFAULT_LAYOUT): Sheet {
  let best: Sheet | null = null;
  for (const [pw, ph] of orientations(paper, o)) {
    const s = shelf(pw, ph, items, o);
    if (!best || s.overflow < best.overflow) best = s;
  }
  return best!;
}

/** 2 つの枠が重なっていないか（テスト・検査用） */
export function overlaps(a: Cell, b: Cell): boolean {
  return a.x < b.x + b.w - EPS && b.x < a.x + a.w - EPS && a.y < b.y + b.h - EPS && b.y < a.y + a.h - EPS;
}

/** 切り取り線（トンボ）の線分。各写真の角から外側へ len mm（ほかの写真に重ならない長さ） */
export function cropMarks(cells: Cell[], len: number, offset = 0.5): Array<[number, number, number, number]> {
  const out: Array<[number, number, number, number]> = [];
  for (const c of cells) {
    const xs = [c.x, c.x + c.w];
    const ys = [c.y, c.y + c.h];
    for (const x of xs)
      for (const y of ys) {
        const sx = x === c.x ? -1 : 1;
        const sy = y === c.y ? -1 : 1;
        out.push([x, y + sy * offset, x, y + sy * (offset + len)]);
        out.push([x + sx * offset, y, x + sx * (offset + len), y]);
      }
  }
  return out;
}
