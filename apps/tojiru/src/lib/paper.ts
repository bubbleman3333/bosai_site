/** 用紙サイズと、画像を用紙に並べるときの配置計算（単位はポイント。1pt = 1/72 インチ） */

export const MM = 72 / 25.4;
export const mm2pt = (mm: number) => mm * MM;
export const pt2mm = (pt: number) => pt / MM;

export type PaperId = 'A3' | 'A4' | 'A5' | 'B4' | 'B5' | 'letter' | 'legal' | 'postcard' | 'L' | 'image';

/** 縦向きの幅×高さ（mm）。B 判は日本の JIS B */
export const PAPERS: { id: Exclude<PaperId, 'image'>; label: string; mm: [number, number] }[] = [
  { id: 'A4', label: 'A4（210×297mm）', mm: [210, 297] },
  { id: 'A3', label: 'A3（297×420mm）', mm: [297, 420] },
  { id: 'A5', label: 'A5（148×210mm）', mm: [148, 210] },
  { id: 'B4', label: 'B4（257×364mm）', mm: [257, 364] },
  { id: 'B5', label: 'B5（182×257mm）', mm: [182, 257] },
  { id: 'letter', label: 'レター（8.5×11 インチ）', mm: [215.9, 279.4] },
  { id: 'legal', label: 'リーガル（8.5×14 インチ）', mm: [215.9, 355.6] },
  { id: 'postcard', label: 'はがき（100×148mm）', mm: [100, 148] },
  { id: 'L', label: 'L 判（89×127mm）', mm: [89, 127] },
];

export type Orientation = 'auto' | 'portrait' | 'landscape';

/** 画像の 1px を何 pt にするか（「画像と同じ大きさ」のとき。96dpi 相当） */
export const PX_TO_PT = 72 / 96;

export function paperSize(id: Exclude<PaperId, 'image'>, orientation: 'portrait' | 'landscape'): [number, number] {
  const p = PAPERS.find((x) => x.id === id) ?? PAPERS[0];
  const w = mm2pt(p.mm[0]);
  const h = mm2pt(p.mm[1]);
  return orientation === 'landscape' ? [h, w] : [w, h];
}

/** 1 枚に n 個並べるときの列×行（縦向きの用紙で） */
export function gridFor(n: number, landscape: boolean): [number, number] {
  const table: Record<number, [number, number]> = { 1: [1, 1], 2: [1, 2], 3: [1, 3], 4: [2, 2], 6: [2, 3], 8: [2, 4], 9: [3, 3], 12: [3, 4], 16: [4, 4] };
  const [c, r] = table[n] ?? [Math.ceil(Math.sqrt(n)), Math.ceil(n / Math.ceil(Math.sqrt(n)))];
  return landscape ? [r, c] : [c, r];
}

export type Rect = { x: number; y: number; w: number; h: number };

/** 箱の中に、縦横比を保って収める（中央寄せ）。upscale=false なら元より大きくしない */
export function fitInto(iw: number, ih: number, box: Rect, upscale = true): Rect {
  let s = Math.min(box.w / iw, box.h / ih);
  if (!upscale) s = Math.min(s, 1);
  const w = iw * s;
  const h = ih * s;
  return { x: box.x + (box.w - w) / 2, y: box.y + (box.h - h) / 2, w, h };
}

export type ImageLayout = {
  paper: PaperId;
  orientation: Orientation;
  /** 余白（mm） */
  margin: number;
  /** 1 枚に並べる数 */
  perPage: number;
  /** 画像どうしの間隔（mm） */
  gap: number;
};

export const DEFAULT_LAYOUT: ImageLayout = { paper: 'A4', orientation: 'auto', margin: 10, perPage: 1, gap: 5 };

/**
 * 画像（ピクセルの幅×高さ）の並びを用紙に配置する。戻り値は用紙ごとの大きさと、各画像の位置（PDF 座標。左下原点）。
 * 画像は左上から右へ、上から下へ並べる。
 */
export function layoutImages(images: { w: number; h: number }[], L: ImageLayout): { size: [number, number]; items: { index: number; rect: Rect }[] }[] {
  const sheets: { size: [number, number]; items: { index: number; rect: Rect }[] }[] = [];
  const per = L.paper === 'image' ? 1 : Math.max(1, Math.floor(L.perPage));
  const m = mm2pt(Math.max(0, L.margin));
  const gap = mm2pt(Math.max(0, L.gap));
  for (let start = 0; start < images.length; start += per) {
    const group = images.slice(start, start + per);
    if (L.paper === 'image') {
      const im = group[0];
      const w = im.w * PX_TO_PT;
      const h = im.h * PX_TO_PT;
      sheets.push({ size: [w + 2 * m, h + 2 * m], items: [{ index: start, rect: { x: m, y: m, w, h } }] });
      continue;
    }
    let landscape: boolean;
    if (L.orientation === 'auto') landscape = per === 1 ? group[0].w > group[0].h : per === 2 ? group.every((g) => g.w <= g.h) && group.length === 2 : false;
    else landscape = L.orientation === 'landscape';
    const [pw, ph] = paperSize(L.paper, landscape ? 'landscape' : 'portrait');
    const [cols, rows] = gridFor(per, landscape);
    const cw = (pw - 2 * m - gap * (cols - 1)) / cols;
    const ch = (ph - 2 * m - gap * (rows - 1)) / rows;
    const items = group.map((im, k) => {
      const c = k % cols;
      const r = Math.floor(k / cols);
      const cell: Rect = { x: m + c * (cw + gap), y: ph - m - (r + 1) * ch - r * gap, w: cw, h: ch };
      return { index: start + k, rect: fitInto(im.w, im.h, cell) };
    });
    sheets.push({ size: [pw, ph], items });
  }
  return sheets;
}

/** 「210×297mm」のような表示 */
export function describeSize(wPt: number, hPt: number): string {
  const w = Math.round(pt2mm(wPt));
  const h = Math.round(pt2mm(hPt));
  for (const p of PAPERS) {
    const [a, b] = p.mm.map(Math.round);
    if ((Math.abs(w - a) <= 2 && Math.abs(h - b) <= 2) || (Math.abs(w - b) <= 2 && Math.abs(h - a) <= 2)) return `${p.id === 'letter' ? 'レター' : p.id === 'legal' ? 'リーガル' : p.id === 'postcard' ? 'はがき' : p.id === 'L' ? 'L 判' : p.id}${w > h ? ' 横' : ''}`;
  }
  return `${w}×${h}mm`;
}
