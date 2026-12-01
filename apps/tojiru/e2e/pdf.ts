/** E2E で保存した PDF を Node 側で調べる（pdf-lib でページ数・大きさ・回転・情報、pdf.js で文字と位置） */
import { PDFDocument, PDFName, PDFDict } from 'pdf-lib';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';
import { resolve } from 'node:path';

const FONTS = resolve(import.meta.dirname, '../node_modules/pdfjs-dist/standard_fonts/') + '/';

export async function pdfInfo(bytes: Uint8Array) {
  const doc = await PDFDocument.load(bytes, { updateMetadata: false });
  // getTitle() などは情報辞書が無いと作ってしまうので、先に調べる
  const hasInfo = !!doc.context.trailerInfo.Info;
  return {
    pages: doc.getPages().map((p) => {
      const { width, height } = p.getSize();
      return { w: Math.round(width), h: Math.round(height), rot: p.getRotation().angle };
    }),
    title: doc.getTitle(),
    author: doc.getAuthor(),
    producer: doc.getProducer(),
    hasInfo,
    /** ページごとの画像 XObject の数 */
    images: doc.getPages().map((p) => {
      const xo = p.node.Resources()?.lookup(PDFName.of('XObject'));
      return xo instanceof PDFDict ? xo.keys().length : 0;
    }),
  };
}

/** ページごとの文字と、その位置（回転を反映した見た目の座標。左上原点、0〜1 の割合） */
export async function pdfTexts(bytes: Uint8Array): Promise<{ text: string; items: { s: string; x: number; y: number }[] }[]> {
  const task = getDocument({ data: bytes.slice(), standardFontDataUrl: FONTS });
  const doc = await task.promise;
  const out: { text: string; items: { s: string; x: number; y: number }[] }[] = [];
  for (let i = 1; i <= doc.numPages; i++) {
    const page = await doc.getPage(i);
    const vp = page.getViewport({ scale: 1 });
    const tc = await page.getTextContent();
    const items = (tc.items as { str: string; transform: number[] }[])
      .filter((t) => t.str.trim())
      .map((t) => {
        const [x, y] = vp.convertToViewportPoint(t.transform[4], t.transform[5]);
        return { s: t.str, x: x / vp.width, y: y / vp.height };
      });
    out.push({ text: items.map((t) => t.s).join(' '), items });
  }
  await task.destroy();
  return out;
}
