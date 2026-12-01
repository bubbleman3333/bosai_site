/**
 * 紙面の寸法（すべて mm）。A4 の汎用ラベル・封筒・はがき・名刺用紙の配置の計算。
 * メーカーの型番は書かない（面の数と寸法で選ぶ）。余白と間隔は画面で編集できる。
 */

export const A4 = { w: 210, h: 297 } as const;

export type SheetLayout = {
  cols: number;
  rows: number;
  /** 1 面の幅・高さ */
  w: number;
  h: number;
  /** 用紙の上端・左端から 1 面目までの余白 */
  top: number;
  left: number;
  /** 面と面の間隔（横・縦） */
  gapX: number;
  gapY: number;
};

export type LabelPreset = { id: string; name: string; layout: SheetLayout };

/** 面の大きさと間隔から、用紙の中央に置いたときの余白を出す */
export function centered(cols: number, rows: number, w: number, h: number, gapX = 0, gapY = 0, paper = A4): SheetLayout {
  const round = (n: number) => Math.round(n * 100) / 100;
  return { cols, rows, w, h, gapX, gapY, left: round((paper.w - (cols * w + (cols - 1) * gapX)) / 2), top: round((paper.h - (rows * h + (rows - 1) * gapY)) / 2) };
}

export const LABEL_PRESETS: LabelPreset[] = [
  { id: '8', name: '8面（2列×4段・99.1×67.7mm）', layout: centered(2, 4, 99.1, 67.7, 2.5, 0) },
  { id: '10', name: '10面（2列×5段・86.4×50.8mm）', layout: centered(2, 5, 86.4, 50.8, 2.5, 0) },
  { id: '12', name: '12面（2列×6段・86.4×42.3mm）', layout: centered(2, 6, 86.4, 42.3, 2.5, 0) },
  { id: '12f', name: '12面・余白なし（2列×6段・105×49.5mm）', layout: centered(2, 6, 105, 49.5, 0, 0) },
  { id: '18', name: '18面（2列×9段・86.4×31mm）', layout: centered(2, 9, 86.4, 31, 2.5, 0) },
  { id: '21', name: '21面（3列×7段・63.5×38.1mm）', layout: centered(3, 7, 63.5, 38.1, 2.5, 0) },
  { id: '24', name: '24面（3列×8段・66×33.9mm）', layout: centered(3, 8, 66, 33.9, 2, 0) },
  { id: '24f', name: '24面・余白なし（3列×8段・70×37.125mm）', layout: centered(3, 8, 70, 37.125, 0, 0) },
  { id: '44', name: '44面（4列×11段・48.3×25.4mm）', layout: centered(4, 11, 48.3, 25.4, 0, 0) },
];

export const presetById = (id: string) => LABEL_PRESETS.find((p) => p.id === id);

export type Rect = { x: number; y: number; w: number; h: number };

/** シートの各面の位置（左上から右へ、段ごと。mm） */
export function cellRects(l: SheetLayout): Rect[] {
  const out: Rect[] = [];
  for (let r = 0; r < l.rows; r++)
    for (let c = 0; c < l.cols; c++) out.push({ x: round2(l.left + c * (l.w + l.gapX)), y: round2(l.top + r * (l.h + l.gapY)), w: l.w, h: l.h });
  return out;
}
const round2 = (n: number) => Math.round(n * 100) / 100;

/** はみ出しの確認（用紙の外に出る面があるか） */
export function layoutProblems(l: SheetLayout, paper = A4): string[] {
  const p: string[] = [];
  if (!(l.cols >= 1 && l.rows >= 1 && l.w > 0 && l.h > 0)) return ['列・段・面の大きさを入れてください'];
  const right = l.left + l.cols * l.w + (l.cols - 1) * l.gapX;
  const bottom = l.top + l.rows * l.h + (l.rows - 1) * l.gapY;
  if (l.left < 0 || l.top < 0) p.push('余白がマイナスです');
  if (right > paper.w + 0.01) p.push(`右端が用紙からはみ出します（${round2(right - paper.w)}mm）`);
  if (bottom > paper.h + 0.01) p.push(`下端が用紙からはみ出します（${round2(bottom - paper.h)}mm）`);
  return p;
}

/**
 * 面に入れるものをページに分ける。start は 1 枚目の何面目から使うか（1 から。使いかけのシート用）。
 * 空ける面は null。2 枚目からは 1 面目から使う。
 */
export function paginate<T>(items: T[], perPage: number, start = 1, copies = 1): (T | null)[][] {
  const s = Math.min(Math.max(1, Math.floor(start) || 1), perPage);
  const all: (T | null)[] = [];
  for (let i = 1; i < s; i++) all.push(null);
  for (const it of items) for (let k = 0; k < Math.max(1, copies); k++) all.push(it);
  const pages: (T | null)[][] = [];
  for (let i = 0; i < all.length; i += perPage) {
    const p = all.slice(i, i + perPage);
    while (p.length < perPage) p.push(null);
    pages.push(p);
  }
  return pages.length ? pages : [Array.from({ length: perPage }, () => null)];
}

/** 開始位置の番号 → 列・段（1 から） */
export const startToColRow = (start: number, cols: number) => ({ col: ((start - 1) % cols) + 1, row: Math.floor((start - 1) / cols) + 1 });

// ---- 封筒・はがき ----

export type EnvelopeId = 'hagaki' | 'naga3' | 'naga4' | 'you2' | 'you4' | 'kaku2';
export type Envelope = { id: EnvelopeId; name: string; short: string; w: number; h: number; note: string };

export const ENVELOPES: Envelope[] = [
  { id: 'hagaki', name: 'はがき（100×148mm）', short: 'はがき', w: 100, h: 148, note: '通常はがき・年賀はがき・往復はがきの往信面' },
  { id: 'naga3', name: '長形3号（120×235mm）', short: '長形3号', w: 120, h: 235, note: 'A4 を三つ折りで入れる定番の封筒' },
  { id: 'naga4', name: '長形4号（90×205mm）', short: '長形4号', w: 90, h: 205, note: 'B5 を四つ折り・A4 を四つ折りで入れる封筒' },
  { id: 'you2', name: '洋形2号（114×162mm）', short: '洋形2号', w: 114, h: 162, note: '招待状・カード用（縦長に置いて印刷）' },
  { id: 'you4', name: '洋形4号（105×235mm）', short: '洋形4号', w: 105, h: 235, note: 'A4 三つ折りが入る洋封筒（縦長に置いて印刷）' },
  { id: 'kaku2', name: '角形2号（240×332mm）', short: '角形2号', w: 240, h: 332, note: 'A4 を折らずに入れる大きな封筒（定形外）' },
];
export const envelopeById = (id: string) => ENVELOPES.find((e) => e.id === id) ?? ENVELOPES[1];

/**
 * 郵便番号枠の位置（はがきの規格に合わせた目安）。右端からの距離で決め、封筒の幅に合わせて置く。
 * 枠は 3 桁と 4 桁のあいだが少し広い。プリンタのずれや封筒ごとの違いは補正で合わせる。
 */
export const ZIP_BOX = { w: 5.7, h: 8, top: 12, fromRight: [56.0, 49.0, 42.0, 34.3, 27.5, 20.7, 13.9] } as const;

export function zipBoxes(paperW: number, dx = 0, dy = 0, top: number = ZIP_BOX.top): Rect[] {
  return ZIP_BOX.fromRight.map((r) => ({ x: round2(paperW - r + dx), y: round2(top + dy), w: ZIP_BOX.w, h: ZIP_BOX.h }));
}

/** 差出人の郵便番号枠（はがきの左下。規格の目安） */
export function senderZipBoxes(paperW: number, paperH: number, dx = 0, dy = 0): Rect[] {
  const w = 4;
  const h = 6.5;
  const xs = [5.7, 9.7, 13.7, 18.3, 22.3, 26.3, 30.3].map((x) => (x * paperW) / 100);
  return xs.map((x) => ({ x: round2(x + dx), y: round2(paperH - 7 - h + dy), w, h }));
}

// ---- 名刺 ----

export const CARD = { w: 91, h: 55 } as const;
/** A4 10 面の名刺用紙（2 列×5 段・91×55mm・余白 上 11mm・左 14mm） */
export const CARD_SHEET: SheetLayout = { cols: 2, rows: 5, w: 91, h: 55, top: 11, left: 14, gapX: 0, gapY: 0 };

/**
 * 両面印刷の裏面の並び。用紙を長辺で裏返すと左右が入れ替わるので、裏面は列を左右逆に置く。
 * 返り値: 裏面の i 番目の面に入れる、表面の面の番号
 */
export function backOrder(cols: number, rows: number, flip: 'long' | 'short' = 'long'): number[] {
  const out: number[] = [];
  for (let r = 0; r < rows; r++)
    for (let c = 0; c < cols; c++) {
      const fr = flip === 'long' ? r : rows - 1 - r;
      const fc = flip === 'long' ? cols - 1 - c : c;
      out.push(fr * cols + fc);
    }
  return out;
}

/** ずれの補正（mm）を足した Rect */
export const shift = (r: Rect, dx: number, dy: number): Rect => ({ ...r, x: round2(r.x + dx), y: round2(r.y + dy) });

export const MM_PER_PT = 25.4 / 72;
