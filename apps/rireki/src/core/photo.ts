/**
 * 証明写真の切り抜き（縦 4cm × 横 3cm = 縦横比 4:3）の計算。描画（canvas）は画面側で行う。
 * 画像は端末の中だけで処理し、外部には送らない。
 */

/** 横 : 縦 = 3 : 4 */
export const PHOTO_RATIO = 3 / 4;
/** 書き出す大きさ（横 450 × 縦 600 px。印刷の 3cm で約 380dpi） */
export const OUT_W = 450;
export const OUT_H = 600;

export type CropState = {
  /** 1 = 枠にちょうど収まる最小の拡大。最大 4 */
  zoom: number;
  /** 切り抜き枠の中心の位置（元画像の幅・高さに対する 0〜1） */
  cx: number;
  cy: number;
};

export const initialCrop = (): CropState => ({ zoom: 1, cx: 0.5, cy: 0.42 });

/** 元画像から切り抜く範囲（px）。枠が画像からはみ出さないように中心を寄せる */
export function cropRect(imgW: number, imgH: number, s: CropState): { sx: number; sy: number; sw: number; sh: number; cx: number; cy: number } {
  const zoom = Math.min(4, Math.max(1, s.zoom || 1));
  // 倍率 1 で、3:4 の枠が画像に収まる最大の大きさ
  let sw = imgW;
  let sh = sw / PHOTO_RATIO;
  if (sh > imgH) {
    sh = imgH;
    sw = sh * PHOTO_RATIO;
  }
  sw /= zoom;
  sh /= zoom;
  const minCx = sw / 2 / imgW;
  const maxCx = 1 - minCx;
  const minCy = sh / 2 / imgH;
  const maxCy = 1 - minCy;
  const cx = Math.min(maxCx, Math.max(minCx, s.cx));
  const cy = Math.min(maxCy, Math.max(minCy, s.cy));
  return { sx: cx * imgW - sw / 2, sy: cy * imgH - sh / 2, sw, sh, cx, cy };
}

/** 枠の中でドラッグした量（枠の幅・高さに対する割合）だけ、中心を逆向きに動かす */
export function panBy(imgW: number, imgH: number, s: CropState, dxFrac: number, dyFrac: number): CropState {
  const r = cropRect(imgW, imgH, s);
  const next = { ...s, cx: r.cx - (dxFrac * r.sw) / imgW, cy: r.cy - (dyFrac * r.sh) / imgH };
  const c = cropRect(imgW, imgH, next);
  return { zoom: s.zoom, cx: c.cx, cy: c.cy };
}

/** 書き出す大きさ（元画像が小さいときは拡大しない） */
export function outputSize(sw: number): { w: number; h: number } {
  const w = Math.max(90, Math.min(OUT_W, Math.round(sw)));
  return { w, h: Math.round(w / PHOTO_RATIO) };
}
