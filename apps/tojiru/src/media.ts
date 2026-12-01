/** 画面側の画像まわり（画像の読み込みと向きの補正・透かしの描画・PDF→画像・ダウンロード） */
import { jpegOrientation, type Kind } from './lib/sniff.ts';

export type NormalizedImage = { blob: Blob; mime: 'image/jpeg' | 'image/png'; w: number; h: number };

function toBlob(c: HTMLCanvasElement, type: string, quality?: number): Promise<Blob> {
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('toBlob'))), type, quality));
}

/**
 * PDF に入れられる形（JPEG / PNG）にそろえる。EXIF の向きは画素に反映する（pdf-lib は向きを見ないため）。
 * そのまま使えるときは元のバイト列をそのまま使う（画質を落とさない）。
 */
export async function normalizeImage(file: Blob, kind: Kind): Promise<NormalizedImage> {
  const head = new Uint8Array(await file.slice(0, 256 * 1024).arrayBuffer());
  const orient = kind === 'jpeg' ? jpegOrientation(head) : 1;
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' });
  const w = bmp.width;
  const h = bmp.height;
  if ((kind === 'jpeg' && orient === 1) || kind === 'png') {
    bmp.close();
    return { blob: file, mime: kind === 'png' ? 'image/png' : 'image/jpeg', w, h };
  }
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  if (kind === 'jpeg') {
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
  }
  ctx.drawImage(bmp, 0, 0);
  bmp.close();
  const mime = kind === 'jpeg' ? 'image/jpeg' : 'image/png';
  return { blob: await toBlob(c, mime, 0.92), mime, w, h };
}

export const WM_FONT = `'Hiragino Sans', 'Hiragino Kaku Gothic ProN', 'Noto Sans JP', 'Yu Gothic', Meiryo, IPAGothic, sans-serif`;

/**
 * 透かしの文字を PNG に描く（日本語も、端末のフォントで描くのでフォントを埋めこまずに済む）。
 * 戻り値の w, h は PDF に置くときの大きさ（pt）。
 */
export async function renderWatermark(text: string, sizePt: number, color: string): Promise<{ png: Uint8Array; w: number; h: number }> {
  const scale = 4;
  const fontPx = sizePt * scale;
  const c = document.createElement('canvas');
  const ctx = c.getContext('2d')!;
  const font = `700 ${fontPx}px ${WM_FONT}`;
  ctx.font = font;
  const m = ctx.measureText(text);
  const pad = Math.ceil(fontPx * 0.15);
  c.width = Math.max(1, Math.ceil(m.width + pad * 2));
  c.height = Math.ceil(fontPx * 1.3 + pad * 2);
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textBaseline = 'middle';
  ctx.fillText(text, pad, c.height / 2);
  const png = new Uint8Array(await (await toBlob(c, 'image/png')).arrayBuffer());
  return { png, w: c.width / scale, h: c.height / scale };
}

/** 画像（Blob）を回転して描く（PDF→画像で画像のページを書き出すとき） */
export async function rasterImage(blob: Blob, rot: number, maxSide: number): Promise<HTMLCanvasElement> {
  const bmp = await createImageBitmap(blob);
  const s = Math.min(1, maxSide / Math.max(bmp.width, bmp.height));
  const w = Math.round(bmp.width * s);
  const h = Math.round(bmp.height * s);
  const swap = rot % 180 !== 0;
  const c = document.createElement('canvas');
  c.width = swap ? h : w;
  c.height = swap ? w : h;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  ctx.translate(c.width / 2, c.height / 2);
  ctx.rotate((rot * Math.PI) / 180);
  ctx.drawImage(bmp, -w / 2, -h / 2, w, h);
  bmp.close();
  return c;
}

export function blankCanvas(wPt: number, hPt: number, scale: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(wPt * scale));
  c.height = Math.max(1, Math.round(hPt * scale));
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, c.width, c.height);
  return c;
}

export async function canvasBytes(c: HTMLCanvasElement, format: 'png' | 'jpeg', quality: number): Promise<Uint8Array> {
  return new Uint8Array(await (await toBlob(c, format === 'png' ? 'image/png' : 'image/jpeg', quality)).arrayBuffer());
}

/** ダウンロード（端末に保存）。サーバーには送らない */
export function download(data: Uint8Array | Blob, name: string, mime: string) {
  const blob = data instanceof Blob ? data : new Blob([data as Uint8Array<ArrayBuffer>], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
