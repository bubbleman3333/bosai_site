/**
 * 紙面のレイアウト（mm 単位）。問題の種類ごとの大きさから、1 ページの列数・行数とページ分けを決める。
 * 印刷は CSS の mm で描くので、ここで決めた寸法がそのまま紙の寸法になる。
 */
import type { Problem, Tok } from '../gen/types.ts';
import type { MasuOpts, Orient, Paper } from './settings.ts';

export const PAPER_MM: Record<Paper, { w: number; h: number }> = {
  A4: { w: 210, h: 297 },
  // 日本の B5（JIS B5）。CSS の「B5」は ISO B5（176×250mm）なので mm で指定する
  B5: { w: 182, h: 257 },
};
export const MARGIN = 12;
/** 題名の行・名前と日付の行・下の小さな注記 */
export const HEAD_MM = 13;
export const NAME_MM = 11;
export const FOOT_MM = 6;

export function pageSize(paper: Paper, orient: Orient): { w: number; h: number } {
  const p = PAPER_MM[paper];
  return orient === 'landscape' ? { w: p.h, h: p.w } : p;
}

/** 紙の中で問題を並べられる範囲 */
export function contentBox(paper: Paper, orient: Orient, nameDate: boolean): { w: number; h: number } {
  const p = pageSize(paper, orient);
  return { w: p.w - MARGIN * 2, h: p.h - MARGIN * 2 - HEAD_MM - (nameDate ? NAME_MM : 0) - FOOT_MM };
}

const tokLen = (t: Tok, ansLen: number): number => {
  switch (t.t) {
    case 'n': return t.v.length * 0.62 + 0.6;
    case 'op': return 1.3;
    case 'txt': return t.v.length * 1.05 + 0.3;
    case 'f': return Math.max(String(t.n).length, String(t.d).length) * 0.62 + (t.w ? String(t.w).length * 0.62 : 0) + 1;
    case 'box': return Math.max(2.4, ansLen * 0.62 + 1.4);
  }
};

/** 1 問の大きさ（mm）。w は最低限の幅、h は高さ */
export function cellSize(p: Problem): { w: number; h: number } {
  const ansLen = Math.max(...p.fields.map((f) => f.answer.length));
  switch (p.view) {
    case 'hissan': {
      const h = p.hissan!;
      if (h.op === '÷') {
        const cols = h.b.length + h.a.length + 1;
        return { w: cols * 7.5 + 16, h: 18 + Math.min(h.a.length, 4) * 13 };
      }
      // 小数点はマスを使わない。小数のたし算・ひき算は小数点でそろえるので、整数部分と小数部分を別に数える
      const dl = (x: string) => x.replace('.', '').length;
      const ip = (x: string) => x.split('.')[0].length;
      const fp = (x: string) => (x.split('.')[1] ?? '').length;
      const all = [h.a, h.b, h.result, ...(h.partials ?? [])];
      const cols = (h.op === '×' ? Math.max(...all.map(dl)) : Math.max(...all.map(ip)) + Math.max(...all.map(fp))) + 1;
      const rows = 4 + (h.op === '×' && h.partials ? h.partials.length : 0);
      return { w: cols * 7.5 + 14, h: rows * 8.2 + 8 };
    }
    case 'clock':
      return { w: 54, h: p.clock?.after ? 66 : 60 };
    case 'money':
      return { w: 92, h: p.text ? 44 : 40 };
    case 'word':
      return { w: 170, h: 40 };
    default: {
      const em = (p.expr ?? []).reduce((s, t) => s + tokLen(t, ansLen), 0);
      const hasFrac = (p.expr ?? []).some((t) => t.t === 'f') || p.fields.some((f) => f.kind === 'frac');
      // 文字の大きさ 5.6mm 前後。番号の幅 9mm
      return { w: Math.max(52, em * 5.6 + 14 + (p.text ? 0 : 0)), h: hasFrac ? 22 : p.text ? 18 : 13 };
    }
  }
}

export type SheetLayout = {
  cols: number;
  rows: number;
  /** 1 行の高さ（mm）。問題が少ないときは書くスペースを広げる */
  rowH: number;
  pages: number[][];
};

export function layoutSheet(problems: Problem[], paper: Paper, orient: Orient, nameDate: boolean): SheetLayout {
  const box = contentBox(paper, orient, nameDate);
  if (!problems.length) return { cols: 1, rows: 1, rowH: box.h, pages: [] };
  let w = 0, h = 0;
  for (const p of problems) {
    const c = cellSize(p);
    w = Math.max(w, c.w);
    h = Math.max(h, c.h);
  }
  const cols = Math.max(1, Math.min(5, Math.floor(box.w / Math.min(w, box.w))));
  const rows = Math.max(1, Math.floor(box.h / h));
  const per = cols * rows;
  const pages: number[][] = [];
  for (let i = 0; i < problems.length; i += per) pages.push(problems.slice(i, i + per).map((_, k) => i + k));
  // 1 ページに収まるときは、使う行だけで紙の高さを分ける（最大で 1.8 倍）
  const usedRows = pages.length === 1 ? Math.ceil(problems.length / cols) : rows;
  const rowH = Math.min(box.h / usedRows, h * 1.8);
  return { cols, rows, rowH: Math.floor(rowH * 10) / 10, pages };
}

/** マス目のレイアウト: 1 ページに何文字（何列／何行）か */
export function layoutMasu(m: MasuOpts, paper: Paper, orient: Orient, nameDate: boolean): { cols: number; rows: number; perPage: number; pages: string[][] } {
  const box = contentBox(paper, orient, nameDate);
  const cols = Math.max(1, Math.floor(box.w / m.size));
  const rows = Math.max(1, Math.floor(box.h / m.size));
  // 縦書きは 1 列に 1 文字、横書きは 1 行に 1 文字
  const perPage = m.dir === 'tate' ? cols : rows;
  const chars = Array.from(m.text.replace(/\s+/g, ''));
  const pages: string[][] = [];
  for (let i = 0; i < Math.max(chars.length, 1); i += perPage) pages.push(chars.slice(i, i + perPage));
  return { cols, rows, perPage, pages };
}
