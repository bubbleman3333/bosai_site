/**
 * canvas への描画（写真の読み込み・調整後の画像・規格サイズの写真・面付けした用紙）。
 * すべて端末の中で処理し、どこにも送信しない。
 */
import { adjustPixels, compositeBackground, featherMask, NO_ADJUST, type Adjust, type Rgb } from './imageops.ts';
import { cropMarks, type Sheet } from './layout.ts';
import { mmToPx } from './specs.ts';
import { matrix, type Transform } from './transform.ts';

/** 読み込んだ写真の長辺の上限（px）。大きすぎる写真は処理が重くなるので縮める */
export const WORK_MAX = 2000;

export type Work = { canvas: HTMLCanvasElement; w: number; h: number; data: ImageData };

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  return c;
}

export const ctx2d = (c: HTMLCanvasElement) => c.getContext('2d', { willReadFrequently: true })!;

/** 画像（ImageBitmap・img・canvas・video）から作業用の画像を作る */
export function toWork(src: CanvasImageSource, sw: number, sh: number): Work {
  const k = Math.min(1, WORK_MAX / Math.max(sw, sh));
  const w = Math.max(1, Math.round(sw * k));
  const h = Math.max(1, Math.round(sh * k));
  const canvas = makeCanvas(w, h);
  const g = ctx2d(canvas);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, w, h);
  g.imageSmoothingQuality = 'high';
  g.drawImage(src, 0, 0, w, h);
  return { canvas, w, h, data: g.getImageData(0, 0, w, h) };
}

export class LoadError extends Error {}

/** ファイルを読み込む（スマホの写真の向き（EXIF）を反映） */
export async function loadFile(file: Blob): Promise<Work> {
  if (/heic|heif/i.test(file.type)) {
    // HEIC は Safari 以外では読めないことが多い。読めなければ案内を出す
    try {
      return await loadViaImg(file);
    } catch {
      throw new LoadError('HEIC 形式の写真を読み込めませんでした。iPhone の「設定 → カメラ → フォーマット → 互換性優先」にするか、スクリーンショットや JPEG で読み込んでください。');
    }
  }
  if (file.type && !file.type.startsWith('image/')) throw new LoadError('画像ファイル（JPEG・PNG・WebP など）を選んでください。');
  if ('createImageBitmap' in window) {
    try {
      const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
      const w = toWork(bmp, bmp.width, bmp.height);
      bmp.close();
      return w;
    } catch {
      /* img で読み直す */
    }
  }
  return loadViaImg(file);
}

async function loadViaImg(file: Blob): Promise<Work> {
  const url = URL.createObjectURL(file);
  try {
    return await loadUrl(url);
  } finally {
    URL.revokeObjectURL(url);
  }
}

export function loadUrl(url: string): Promise<Work> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(toWork(img, img.naturalWidth, img.naturalHeight));
    img.onerror = () => reject(new LoadError('画像を読み込めませんでした。別の画像を選んでください。'));
    img.src = url;
  });
}

/** 調整と背景を反映した画像 */
export function processed(work: Work, adj: Adjust, mask: Uint8Array | null, bg: Rgb, feather: number): HTMLCanvasElement {
  const out = makeCanvas(work.w, work.h);
  const img = new ImageData(new Uint8ClampedArray(work.data.data), work.w, work.h);
  adjustPixels(img.data, { ...adj, mono: false });
  if (mask) compositeBackground(img.data, featherMask(mask, work.w, work.h, feather), bg);
  if (adj.mono) adjustPixels(img.data, { ...NO_ADJUST, mono: true });
  ctx2d(out).putImageData(img, 0, 0);
  return out;
}

/** 規格サイズの写真 1 枚（dpi 指定の px） */
export function renderPhoto(src: HTMLCanvasElement, t: Transform, wMm: number, hMm: number, dpi: number): HTMLCanvasElement {
  const pw = mmToPx(wMm, dpi);
  const ph = mmToPx(hMm, dpi);
  const c = makeCanvas(pw, ph);
  const g = ctx2d(c);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, pw, ph);
  g.imageSmoothingEnabled = true;
  g.imageSmoothingQuality = 'high';
  g.setTransform(...matrix(src.width, src.height, pw, ph, t));
  g.drawImage(src, 0, 0);
  g.setTransform(1, 0, 0, 1, 0, 0);
  return c;
}

export type SheetOpts = { cut: 'marks' | 'frame' | 'none'; label: string | null };

/** 面付けした用紙（広告などは入れない。写真・切り取り線・サイズ表記だけ） */
export function renderSheet(sheet: Sheet, photos: Record<string, HTMLCanvasElement>, dpi: number, o: SheetOpts): HTMLCanvasElement {
  const k = dpi / 25.4;
  const c = makeCanvas(mmToPx(sheet.w, dpi), mmToPx(sheet.h, dpi));
  const g = ctx2d(c);
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, c.width, c.height);
  g.imageSmoothingQuality = 'high';
  for (const cell of sheet.cells) {
    const p = photos[cell.key];
    if (!p) continue;
    const x = Math.round(cell.x * k);
    const y = Math.round(cell.y * k);
    g.drawImage(p, x, y, Math.round((cell.x + cell.w) * k) - x, Math.round((cell.y + cell.h) * k) - y);
  }
  const lw = Math.max(1, 0.12 * k);
  g.strokeStyle = '#8a8a8a';
  g.lineWidth = lw;
  if (o.cut === 'frame') {
    for (const cell of sheet.cells) g.strokeRect(cell.x * k - lw / 2, cell.y * k - lw / 2, cell.w * k + lw, cell.h * k + lw);
  } else if (o.cut === 'marks') {
    g.beginPath();
    for (const [x1, y1, x2, y2] of cropMarks(sheet.cells, 1.8, 0.4)) {
      g.moveTo(x1 * k, y1 * k);
      g.lineTo(x2 * k, y2 * k);
    }
    g.stroke();
  }
  if (o.label && sheet.cells.length) {
    const top = Math.min(...sheet.cells.map((x) => x.y));
    const bottom = sheet.h - Math.max(...sheet.cells.map((x) => x.y + x.h));
    const band = Math.max(top, bottom);
    if (band >= 2.2) {
      const size = Math.min(2.4, band * 0.55);
      g.fillStyle = '#6b6b6b';
      g.font = `${size * k}px 'Hiragino Sans','Noto Sans JP','Yu Gothic',Meiryo,sans-serif`;
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      const cy = bottom >= top ? sheet.h - bottom / 2 : top / 2;
      g.fillText(o.label, (sheet.w / 2) * k, cy * k, (sheet.w - 4) * k);
    }
  }
  return c;
}

export function canvasToBlob(c: HTMLCanvasElement, type: 'image/jpeg' | 'image/png', quality = 0.95): Promise<Blob> {
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('toBlob'))), type, quality));
}

export function downloadBlob(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

/** 印刷: 用紙と同じ大きさ（mm）で 1 枚の画像を印刷する。ページの余白は 0 */
export function printImage(dataUrl: string, wMm: number, hMm: number): void {
  let area = document.getElementById('print-area');
  if (!area) {
    area = document.createElement('div');
    area.id = 'print-area';
    document.body.append(area);
  }
  area.innerHTML = '';
  const img = document.createElement('img');
  img.src = dataUrl;
  img.alt = '印刷する用紙';
  img.style.width = `${wMm}mm`;
  img.style.height = `${hMm}mm`;
  area.append(img);
  let style = document.getElementById('print-page') as HTMLStyleElement | null;
  if (!style) {
    style = document.createElement('style');
    style.id = 'print-page';
    document.head.append(style);
  }
  style.textContent = `@page{size:${wMm}mm ${hMm}mm;margin:0}`;
  const go = () => setTimeout(() => window.print(), 50);
  if (img.complete) go();
  else img.onload = go;
}

/**
 * 試し用のサンプル画像（人物の写真ではなく、図形で描いた人型のイラスト）。
 * 背景は淡い水色で、背景を白にする機能も試せる。
 */
export function sampleCanvas(w = 1200, h = 1600): HTMLCanvasElement {
  const c = makeCanvas(w, h);
  const g = ctx2d(c);
  const bg = g.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, '#c9dcec');
  bg.addColorStop(1, '#bcd2e6');
  g.fillStyle = bg;
  g.fillRect(0, 0, w, h);
  const cx = w / 2;
  // 体（上着）
  g.fillStyle = '#2b3a55';
  g.beginPath();
  g.moveTo(cx - w * 0.42, h);
  g.bezierCurveTo(cx - w * 0.42, h * 0.78, cx - w * 0.3, h * 0.7, cx - w * 0.12, h * 0.68);
  g.lineTo(cx + w * 0.12, h * 0.68);
  g.bezierCurveTo(cx + w * 0.3, h * 0.7, cx + w * 0.42, h * 0.78, cx + w * 0.42, h);
  g.closePath();
  g.fill();
  // 襟（白い三角）
  g.fillStyle = '#f2f2f2';
  g.beginPath();
  g.moveTo(cx - w * 0.09, h * 0.68);
  g.lineTo(cx, h * 0.8);
  g.lineTo(cx + w * 0.09, h * 0.68);
  g.closePath();
  g.fill();
  // 首
  g.fillStyle = '#e8b99a';
  g.fillRect(cx - w * 0.07, h * 0.56, w * 0.14, h * 0.13);
  // 顔
  g.beginPath();
  g.ellipse(cx, h * 0.42, w * 0.17, h * 0.16, 0, 0, Math.PI * 2);
  g.fill();
  // 髪
  g.fillStyle = '#2a211c';
  g.beginPath();
  g.ellipse(cx, h * 0.34, w * 0.18, h * 0.1, 0, Math.PI, Math.PI * 2);
  g.fill();
  // 目と口
  g.fillStyle = '#2a211c';
  for (const dx of [-0.06, 0.06]) {
    g.beginPath();
    g.ellipse(cx + w * dx, h * 0.42, w * 0.015, h * 0.012, 0, 0, Math.PI * 2);
    g.fill();
  }
  g.strokeStyle = '#a5584a';
  g.lineWidth = w * 0.01;
  g.beginPath();
  g.moveTo(cx - w * 0.04, h * 0.505);
  g.quadraticCurveTo(cx, h * 0.515, cx + w * 0.04, h * 0.505);
  g.stroke();
  return c;
}
