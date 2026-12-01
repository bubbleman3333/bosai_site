/**
 * 保存（PNG・SVG・PDF・ZIP）のための画像作り。ブラウザ専用。
 */
import { canvasToBlob, pngWithDpi, renderToCanvas } from './draw.ts';
import { logoHref } from './icons.ts';
import { cellBox, deflate, makePdf, rgbaToRgb, type Layout, type PdfImage } from './pdf.ts';
import { prepare, sceneToSvg, type Design } from './render.ts';

export const PNG_SIZES = [256, 512, 1024, 2048, 4096];
export const DPI_OPTIONS = [300, 350, 600];
export const MAX_PX = 8000;

export const printPx = (cm: number, dpi: number) => Math.max(64, Math.min(MAX_PX, Math.round((cm / 2.54) * dpi)));

export async function pngBlob(text: string, d: Design, px: number, dpi?: number): Promise<Blob> {
  const r = await renderToCanvas(text, d, px);
  const blob = await canvasToBlob(r.canvas);
  return dpi ? pngWithDpi(blob, dpi) : blob;
}

export function svgString(text: string, d: Design, px = 1024): string {
  const { scene } = prepare(text, d, 1);
  return `<?xml version="1.0" encoding="UTF-8"?>\n${sceneToSvg(scene, { px, logoHref: logoHref(d.logo, d.fg), title: 'QR コード' })}\n`;
}

/** PDF のセル 1 つ分の画像。セルの大きさから 300 dpi 相当の解像度で描く */
export async function pdfTile(text: string, d: Design, l: Layout): Promise<PdfImage> {
  const box = cellBox(l, 0);
  const mm = Math.min(box.w, box.h);
  const px = Math.max(240, Math.min(1600, Math.round((mm / 25.4) * 300)));
  const r = await renderToCanvas(text, d, px);
  const ctx = r.canvas.getContext('2d')!;
  const img = ctx.getImageData(0, 0, r.canvas.width, r.canvas.height);
  const rgb = rgbaToRgb(img.data);
  // 大量に作るときのためにすぐ圧縮して、生データは手放す
  return { width: img.width, height: img.height, rgb: new Uint8Array(0), deflated: await deflate(rgb) };
}

/** 同じ QR を copies 枚並べた PDF */
export async function pdfRepeat(text: string, d: Design, l: Layout, copies: number): Promise<Uint8Array> {
  const tile = await pdfTile(text, d, l);
  return makePdf(Array.from({ length: copies }, () => tile), l);
}

/** 用紙に収まる QR の大きさ（mm）の目安を返す */
export function tileSizeMm(l: Layout): number {
  const b = cellBox(l, 0);
  return Math.round(Math.min(b.w, b.h));
}
