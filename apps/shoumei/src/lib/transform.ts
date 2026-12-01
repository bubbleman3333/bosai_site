/**
 * 切り抜き（位置・拡大・回転）の計算。DOM に触れない純粋な関数。
 * 位置は出力枠の幅・高さに対する割合で持つので、画面の大きさや書き出しの dpi に関係なく同じ切り抜きになる。
 */

export type Transform = {
  /** 枠いっぱい（cover）を 1 とした拡大率 */
  zoom: number;
  /** 画像の中心の、枠の中心からのずれ（枠の幅・高さに対する割合） */
  ox: number;
  oy: number;
  /** 回転（度、時計回り） */
  rot: number;
};

export const IDENTITY: Transform = { zoom: 1, ox: 0, oy: 0, rot: 0 };
export const ZOOM_MIN = 0.5;
export const ZOOM_MAX = 8;
export const ROT_MAX = 45;

/** canvas の setTransform と同じ並び [a, b, c, d, e, f]（x' = a x + c y + e、y' = b x + d y + f） */
export type Matrix = [number, number, number, number, number, number];

export function clampTransform(t: Transform): Transform {
  const n = (v: number, d: number) => (Number.isFinite(v) ? v : d);
  return {
    zoom: Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, n(t.zoom, 1))),
    ox: Math.min(2, Math.max(-2, n(t.ox, 0))),
    oy: Math.min(2, Math.max(-2, n(t.oy, 0))),
    rot: Math.min(ROT_MAX, Math.max(-ROT_MAX, n(t.rot, 0))),
  };
}

/** 枠を覆う最小の倍率（回転なし） */
export const coverScale = (iw: number, ih: number, fw: number, fh: number) => Math.max(fw / iw, fh / ih);

/** 画像座標 → 枠の座標（px）の行列 */
export function matrix(iw: number, ih: number, fw: number, fh: number, t: Transform): Matrix {
  const s = coverScale(iw, ih, fw, fh) * t.zoom;
  const r = (t.rot * Math.PI) / 180;
  const cos = Math.cos(r) * s;
  const sin = Math.sin(r) * s;
  const cx = fw / 2 + t.ox * fw;
  const cy = fh / 2 + t.oy * fh;
  // translate(cx, cy) · rotate(r) · scale(s) · translate(-iw/2, -ih/2)
  return [cos, sin, -sin, cos, cx - cos * (iw / 2) + sin * (ih / 2), cy - sin * (iw / 2) - cos * (ih / 2)];
}

export function apply(m: Matrix, x: number, y: number): [number, number] {
  return [m[0] * x + m[2] * y + m[4], m[1] * x + m[3] * y + m[5]];
}

export function invert(m: Matrix): Matrix {
  const [a, b, c, d, e, f] = m;
  const det = a * d - b * c;
  if (Math.abs(det) < 1e-12) throw new Error('singular');
  return [d / det, -b / det, -c / det, a / det, (c * f - d * e) / det, (b * e - a * f) / det];
}

/** 先に平行移動（枠を画面のどこに描くか） */
export const translate = (m: Matrix, dx: number, dy: number): Matrix => [m[0], m[1], m[2], m[3], m[4] + dx, m[5] + dy];

/**
 * 印刷したときの画像の実効解像度（dpi）。元画像の何 px が写真の 1 インチになるか。
 * wMm: 写真の横幅（mm）
 */
export function effectiveDpi(iw: number, ih: number, wMm: number, hMm: number, t: Transform): number {
  // 枠を 1 mm = 1 単位として計算すれば、s は「元画像 1 px が何 mm か」
  const s = coverScale(iw, ih, wMm, hMm) * t.zoom;
  return 25.4 / s;
}

/** 枠の四隅がすべて画像の内側にあるか（外側だと余白が写る） */
export function coversFrame(iw: number, ih: number, fw: number, fh: number, t: Transform): boolean {
  const inv = invert(matrix(iw, ih, fw, fh, t));
  const pts: Array<[number, number]> = [
    [0, 0],
    [fw, 0],
    [0, fh],
    [fw, fh],
  ];
  return pts.every(([x, y]) => {
    const [u, v] = apply(inv, x, y);
    return u >= -0.5 && v >= -0.5 && u <= iw + 0.5 && v <= ih + 0.5;
  });
}

/** 枠の中の点 (fx, fy) を中心に拡大率を変える（ピンチ・ホイールで指の下が動かないように） */
export function zoomAt(t: Transform, factor: number, fx: number, fy: number, fw: number, fh: number): Transform {
  const z = Math.min(ZOOM_MAX, Math.max(ZOOM_MIN, t.zoom * factor));
  const k = z / t.zoom;
  // 画像の中心（枠座標）を、(fx, fy) を中心に k 倍した位置へ
  const cx = fw / 2 + t.ox * fw;
  const cy = fh / 2 + t.oy * fh;
  const ncx = fx + (cx - fx) * k;
  const ncy = fy + (cy - fy) * k;
  return { ...t, zoom: z, ox: (ncx - fw / 2) / fw, oy: (ncy - fh / 2) / fh };
}

/** ドラッグで動かす（枠の px） */
export const moveBy = (t: Transform, dx: number, dy: number, fw: number, fh: number): Transform => clampTransform({ ...t, ox: t.ox + dx / fw, oy: t.oy + dy / fh });

/**
 * 目の高さとあごの位置などを使わず、写真を規格の枠に収めるための初期値。
 * 縦長の写真は上寄り（顔が上半分にあることが多い）に置く。
 */
export function initialTransform(iw: number, ih: number, fw: number, fh: number): Transform {
  const s = coverScale(iw, ih, fw, fh);
  const extra = ih * s - fh;
  // 縦にはみ出す分の 2 割だけ下げる（上を多めに見せる）
  const oy = extra > 1 ? (extra * 0.2) / fh : 0;
  return { zoom: 1, ox: 0, oy, rot: 0 };
}
