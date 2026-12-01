/**
 * サイズ・向き・切り抜きの計算（DOM に触れない純粋な関数）。
 * 座標の約束:
 * - 「元画像」= デコードした画像（EXIF の向きは反映ずみ）。幅 sw × 高さ sh
 * - 「向きを変えた画像」= 元画像を回転（時計回り）→ 左右・上下反転したもの。切り抜き枠はこの座標で持つ
 */

export type Rotation = 0 | 90 | 180 | 270;
export type Orient = { rotate: Rotation; flipH: boolean; flipV: boolean };
export type Rect = { x: number; y: number; w: number; h: number };
export type Size = { w: number; h: number };

export const NO_ORIENT: Orient = { rotate: 0, flipH: false, flipV: false };

/** 1 辺の上限（ブラウザの canvas の上限より小さめに） */
export const MAX_SIDE = 16384;
/** 画素数の上限（約 1 億画素。超えるとブラウザが canvas を作れないことがある） */
export const MAX_PIXELS = 100_000_000;

export function normRotation(deg: number): Rotation {
  const r = (((Math.round(deg / 90) * 90) % 360) + 360) % 360;
  return r as Rotation;
}

export function orientedSize(w: number, h: number, rotate: Rotation): Size {
  return rotate === 90 || rotate === 270 ? { w: h, h: w } : { w, h };
}

/** 元画像の点 (x, y) が、向きを変えた画像のどこに来るか（テストと切り抜き枠の変換に使う） */
export function mapPoint(x: number, y: number, sw: number, sh: number, o: Orient): { x: number; y: number } {
  let u: number;
  let v: number;
  switch (o.rotate) {
    case 90:
      u = sh - y;
      v = x;
      break;
    case 180:
      u = sw - x;
      v = sh - y;
      break;
    case 270:
      u = y;
      v = sw - x;
      break;
    default:
      u = x;
      v = y;
  }
  const os = orientedSize(sw, sh, o.rotate);
  if (o.flipH) u = os.w - u;
  if (o.flipV) v = os.h - v;
  return { x: u, y: v };
}

/** 向きを変えた画像の上の長方形を、元画像の座標に戻す */
export function toSourceRect(r: Rect, sw: number, sh: number, o: Orient): Rect {
  const os = orientedSize(sw, sh, o.rotate);
  let { x, y } = r;
  const { w, h } = r;
  if (o.flipH) x = os.w - x - w;
  if (o.flipV) y = os.h - y - h;
  switch (o.rotate) {
    case 90:
      return { x: y, y: sh - x - w, w: h, h: w };
    case 180:
      return { x: sw - x - w, y: sh - y - h, w, h };
    case 270:
      return { x: sw - y - h, y: x, w: h, h: w };
    default:
      return { x, y, w, h };
  }
}

/** 比率の文字列（'4:3' など）を数値に。不正・'none' は null */
export function parseRatio(s: string | null | undefined): number | null {
  if (!s) return null;
  const m = /^\s*(\d+(?:\.\d+)?)\s*[:：x×]\s*(\d+(?:\.\d+)?)\s*$/.exec(s);
  if (!m) return null;
  const a = Number(m[1]);
  const b = Number(m[2]);
  if (!(a > 0 && b > 0)) return null;
  return a / b;
}

export type Crop = {
  /** 幅 / 高さ。null は切り抜かない */
  ratio: number | null;
  /** 枠の中心の位置（0〜1、向きを変えた画像に対する割合） */
  cx: number;
  cy: number;
  /** 枠の大きさ（1 = 入る最大の大きさ、0.2 まで） */
  zoom: number;
};

export const CENTER_CROP = { cx: 0.5, cy: 0.5, zoom: 1 };

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v));

/** 切り抜き枠（向きを変えた画像の座標、整数） */
export function cropRect(ow: number, oh: number, c: Crop): Rect {
  if (!c.ratio) return { x: 0, y: 0, w: ow, h: oh };
  let w = ow;
  let h = ow / c.ratio;
  if (h > oh) {
    h = oh;
    w = oh * c.ratio;
  }
  const z = clamp(c.zoom || 1, 0.2, 1);
  w = Math.max(1, Math.round(w * z));
  h = Math.max(1, Math.round(h * z));
  const x = clamp(Math.round(c.cx * ow - w / 2), 0, ow - w);
  const y = clamp(Math.round(c.cy * oh - h / 2), 0, oh - h);
  return { x, y, w, h };
}

/** cm と dpi からピクセル数 */
export function cmToPx(cm: number, dpi: number): number {
  return Math.max(1, Math.round((cm / 2.54) * dpi));
}

export function pxToCm(px: number, dpi: number): number {
  return (px / dpi) * 2.54;
}

export type ResizeMode = 'none' | 'percent' | 'width' | 'height' | 'long' | 'short' | 'box' | 'print';
/** 幅と高さを指定したときの合わせ方: contain=枠に収める（縦横比を保つ）, cover=切り抜いてぴったり, stretch=引き伸ばす */
export type Fit = 'contain' | 'cover' | 'stretch';

export type Resize = {
  mode: ResizeMode;
  percent: number;
  width: number;
  height: number;
  long: number;
  fit: Fit;
  /** 元より大きくしない */
  noEnlarge: boolean;
  printW: number;
  printH: number;
  dpi: number;
};

/** 出力の幅・高さを決めるときに、ぴったりのサイズへ切り抜くべき比率（cover・印刷）。それ以外は null */
export function forcedRatio(r: Resize): number | null {
  if (r.mode === 'box' && r.fit === 'cover' && r.width > 0 && r.height > 0) return r.width / r.height;
  if (r.mode === 'print' && r.printW > 0 && r.printH > 0) return r.printW / r.printH;
  return null;
}

/** 印刷サイズのピクセル数 */
export function printSize(r: Pick<Resize, 'printW' | 'printH' | 'dpi'>): Size {
  return { w: cmToPx(r.printW, r.dpi), h: cmToPx(r.printH, r.dpi) };
}

/**
 * 切り抜いたあとの大きさ (cw × ch) から、出力の大きさを計算する。
 * 縦横比を保つモードは長いほうを基準に丸め、0 にはしない。
 */
export function outputSize(cw: number, ch: number, r: Resize): Size {
  const pos = (n: number) => Number.isFinite(n) && n > 0;
  let w = cw;
  let h = ch;
  const byScale = (s: number) => {
    w = cw * s;
    h = ch * s;
  };
  switch (r.mode) {
    case 'percent':
      if (pos(r.percent)) byScale(r.percent / 100);
      break;
    case 'width':
      if (pos(r.width)) byScale(r.width / cw);
      break;
    case 'height':
      if (pos(r.height)) byScale(r.height / ch);
      break;
    case 'long':
      if (pos(r.long)) byScale(r.long / Math.max(cw, ch));
      break;
    case 'short':
      if (pos(r.long)) byScale(r.long / Math.min(cw, ch));
      break;
    case 'box': {
      const bw = pos(r.width) ? r.width : 0;
      const bh = pos(r.height) ? r.height : 0;
      if (!bw && !bh) break;
      if (r.fit === 'stretch' || r.fit === 'cover') {
        if (bw && bh) {
          w = bw;
          h = bh;
        } else byScale(bw ? bw / cw : bh / ch);
      } else {
        const s = Math.min(bw ? bw / cw : Infinity, bh ? bh / ch : Infinity);
        byScale(s);
      }
      break;
    }
    case 'print': {
      if (pos(r.printW) && pos(r.printH) && pos(r.dpi)) {
        const p = printSize(r);
        w = p.w;
        h = p.h;
      }
      break;
    }
    default:
      break;
  }
  if (r.noEnlarge && r.mode !== 'print' && (w > cw || h > ch)) {
    // 拡大しない: 元の大きさを超える分は、比率を保ったまま元の大きさまで
    const s = Math.min(cw / w, ch / h);
    w *= s;
    h *= s;
  }
  w = Math.max(1, Math.round(w));
  h = Math.max(1, Math.round(h));
  // ブラウザの上限
  if (w > MAX_SIDE || h > MAX_SIDE || w * h > MAX_PIXELS) {
    const s = Math.min(MAX_SIDE / w, MAX_SIDE / h, Math.sqrt(MAX_PIXELS / (w * h)));
    w = Math.max(1, Math.floor(w * s));
    h = Math.max(1, Math.floor(h * s));
  }
  return { w, h };
}

export type Plan = {
  /** 向きを変えた画像の大きさ */
  oriented: Size;
  /** 切り抜き枠（向きを変えた画像の座標） */
  crop: Rect;
  /** 切り抜き枠（元画像の座標） */
  source: Rect;
  /** 出力の大きさ */
  out: Size;
};

/** 元画像の大きさと設定から、切り抜き・出力の大きさをまとめて計算する */
export function makePlan(sw: number, sh: number, o: Orient, crop: Crop, resize: Resize, scale = 1): Plan {
  const oriented = orientedSize(sw, sh, o.rotate);
  const ratio = forcedRatio(resize) ?? crop.ratio;
  const c = cropRect(oriented.w, oriented.h, { ...crop, ratio });
  const out0 = outputSize(c.w, c.h, resize);
  const out = scale === 1 ? out0 : { w: Math.max(1, Math.round(out0.w * scale)), h: Math.max(1, Math.round(out0.h * scale)) };
  return { oriented, crop: c, source: toSourceRect(c, sw, sh, o), out };
}

/** 1,234 KB のような表示 */
export function formatBytes(n: number): string {
  if (!Number.isFinite(n) || n < 0) return '—';
  if (n < 1000) return `${n} B`;
  if (n < 1000 * 1000) return `${(n / 1024).toFixed(n < 10 * 1024 ? 1 : 0)} KB`;
  return `${(n / 1024 / 1024).toFixed(n < 10 * 1024 * 1024 ? 2 : 1)} MB`;
}

/** 削減率（%）。増えたときは負の値 */
export function reduction(before: number, after: number): number {
  if (!(before > 0)) return 0;
  return Math.round((1 - after / before) * 1000) / 10;
}
