/**
 * ブラウザでの描画（Canvas）と読み取り確認。シーン（render.ts）を Canvas に描く。
 */
import { logoHref } from './icons.ts';
import { FONT_STACK, prepare, sceneToSvg, type Design, type Scene } from './render.ts';
import { decodeImageData } from './decode.ts';
import { insertPhys } from './png.ts';

const imageCache = new Map<string, Promise<HTMLImageElement>>();

export function loadImage(src: string): Promise<HTMLImageElement> {
  let p = imageCache.get(src);
  if (!p) {
    p = new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error('画像を読み込めませんでした'));
      img.src = src;
    });
    imageCache.set(src, p);
    if (imageCache.size > 30) imageCache.delete(imageCache.keys().next().value!);
  }
  return p;
}

/** シーンを Canvas に描く。scale は「シーンの 1 単位 = 何 px」 */
export function drawScene(ctx: CanvasRenderingContext2D, s: Scene, logo: HTMLImageElement | null, scale: number, offX = 0, offY = 0) {
  ctx.save();
  ctx.translate(offX, offY);
  ctx.scale(scale, scale);
  for (const r of s.rects) {
    ctx.beginPath();
    ctx.roundRect(r.x, r.y, r.w, r.h, r.r);
    if (r.stroke) {
      ctx.lineWidth = r.sw ?? 1;
      ctx.strokeStyle = r.stroke;
      ctx.stroke();
    } else {
      ctx.fillStyle = r.fill ?? '#fff';
      ctx.fill();
    }
  }
  for (const p of s.paths) {
    if (!p.d) continue;
    ctx.fillStyle = p.fill;
    ctx.fill(new Path2D(p.d), p.evenodd ? 'evenodd' : 'nonzero');
  }
  if (s.logo && logo) {
    const L = s.logo;
    if (L.plate) {
      ctx.beginPath();
      ctx.roundRect(L.plate.x, L.plate.y, L.plate.w, L.plate.h, L.plate.r);
      ctx.fillStyle = L.plate.fill ?? '#fff';
      ctx.fill();
    }
    // 縦横比を保って中央に
    const iw = logo.naturalWidth || logo.width;
    const ih = logo.naturalHeight || logo.height;
    const k = Math.min(L.w / iw, L.h / ih);
    const w = iw * k;
    const h = ih * k;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(logo, L.x + (L.w - w) / 2, L.y + (L.h - h) / 2, w, h);
  }
  if (s.label) {
    const l = s.label;
    ctx.font = `700 ${l.size}px ${FONT_STACK}`;
    ctx.fillStyle = l.fill;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    // 実際の幅で収まらなければ縮める
    const avail = s.width * 0.92;
    const mw = ctx.measureText(l.text).width;
    if (mw > avail) ctx.font = `700 ${(l.size * avail) / mw}px ${FONT_STACK}`;
    ctx.fillText(l.text, l.x, l.y);
  }
  ctx.restore();
}

export type Rendered = {
  canvas: HTMLCanvasElement;
  svg: string;
  scene: Scene;
  version: number;
  ecc: string;
  raised: boolean;
  modules: number;
};

/**
 * 指定した幅（px）の Canvas に描く。セルが小さすぎないときは整数 px にそろえて、にじみを防ぐ（余りは背景で埋める）
 */
export async function renderToCanvas(text: string, d: Design, widthPx: number, canvas?: HTMLCanvasElement): Promise<Rendered> {
  const { matrix, scene: unit, ecc, raised } = prepare(text, d, 1);
  const logoSrc = logoHref(d.logo, d.fg);
  const logo = logoSrc ? await loadImage(logoSrc).catch(() => null) : null;
  const c = canvas ?? document.createElement('canvas');
  let scale = widthPx / unit.width;
  if (scale >= 3) scale = Math.floor(scale);
  const w = Math.round(widthPx);
  const h = Math.round((widthPx * unit.height) / unit.width);
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, w, h);
  if (!d.transparent && d.frame === 'none') {
    ctx.fillStyle = d.bg;
    ctx.fillRect(0, 0, w, h);
  }
  const offX = Math.floor((w - unit.width * scale) / 2);
  const offY = Math.floor((h - unit.height * scale) / 2);
  drawScene(ctx, unit, logo, scale, offX, offY);
  const svg = sceneToSvg(unit, { px: Math.min(1024, w), logoHref: logoSrc, title: 'QR コード' });
  return { canvas: c, svg, scene: unit, version: matrix.version, ecc, raised, modules: matrix.size };
}

/** 生成した QR が本当に読めるかを、独立したデコーダー（jsQR）で確かめる */
export async function verify(text: string, d: Design): Promise<{ ok: boolean; decoded: string | null }> {
  // 実寸に近い小さめの解像度（1 セル 4px 前後）で確かめる
  const { matrix } = prepare(text, d, 1);
  const px = Math.max(160, Math.min(900, (matrix.size + d.margin * 2 + 4) * 4));
  const r = await renderToCanvas(text, { ...d, transparent: false }, px);
  const ctx = r.canvas.getContext('2d')!;
  // 透明背景の場合は白の上に置いた状態で確かめる
  const img = ctx.getImageData(0, 0, r.canvas.width, r.canvas.height);
  const res = decodeImageData(img);
  return { ok: res?.text === text, decoded: res?.text ?? null };
}

export function canvasToBlob(c: HTMLCanvasElement, type = 'image/png', quality?: number): Promise<Blob> {
  return new Promise((resolve, reject) => c.toBlob((b) => (b ? resolve(b) : reject(new Error('画像を作れませんでした'))), type, quality));
}

/** PNG に解像度（dpi）を書き込む（pHYs チャンク）。印刷時に実寸で配置されやすくする */
export async function pngWithDpi(blob: Blob, dpi: number): Promise<Blob> {
  const buf = new Uint8Array(await blob.arrayBuffer());
  return new Blob([insertPhys(buf, dpi) as BlobPart], { type: 'image/png' });
}
