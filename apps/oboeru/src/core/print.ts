/**
 * 印刷用の単語カードの面付け（A4 縦）。
 * 表のページと裏のページを交互に出し、裏のページは左右を反転して並べる（長辺とじの両面印刷で、
 * 紙を裏返したときに同じカードの表と裏が重なる）。
 */

export type PrintSize = 'meishi' | 'large' | 'small';

export const SIZES: Record<PrintSize, { label: string; cols: number; rows: number; w: number; h: number }> = {
  meishi: { label: '名刺サイズ（91×55mm・10 枚）', cols: 2, rows: 5, w: 91, h: 55 },
  large: { label: '大きめ（95×68mm・8 枚）', cols: 2, rows: 4, w: 95, h: 68 },
  small: { label: '小さめ（63×35mm・24 枚）', cols: 3, rows: 8, w: 63, h: 35 },
};

export const A4 = { w: 210, h: 297 };

export type Cell<T> = { item: T; index: number; row: number; col: number; x: number; y: number };
export type Sheet<T> = { side: 'front' | 'back'; page: number; cells: Cell<T>[] };

/** 面の左上（mm）。用紙の中央にそろえる */
export function origin(size: PrintSize) {
  const s = SIZES[size];
  return { x: (A4.w - s.cols * s.w) / 2, y: (A4.h - s.rows * s.h) / 2 };
}

export function layout<T>(items: T[], size: PrintSize, duplex = true): Sheet<T>[] {
  const s = SIZES[size];
  const per = s.cols * s.rows;
  const o = origin(size);
  const sheets: Sheet<T>[] = [];
  for (let p = 0; p * per < items.length; p++) {
    const chunk = items.slice(p * per, (p + 1) * per);
    const place = (mirror: boolean) =>
      chunk.map((item, k) => {
        const row = Math.floor(k / s.cols);
        const col = mirror ? s.cols - 1 - (k % s.cols) : k % s.cols;
        return { item, index: p * per + k, row, col, x: o.x + col * s.w, y: o.y + row * s.h };
      });
    sheets.push({ side: 'front', page: p, cells: place(false) });
    if (duplex) sheets.push({ side: 'back', page: p, cells: place(true) });
  }
  return sheets;
}
