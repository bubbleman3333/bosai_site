import { expect, type Download, type Page } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { inflateSync } from 'node:zlib';
import { PNG } from 'pngjs';
import { decodeImageData } from '../src/lib/decode.ts';
import { makeMatrix, type Ecc } from '../src/lib/qr.ts';

/** 画像を面積平均で縮小する（カメラで撮ったときのように、細部がなじんだ状態にする） */
function shrink(data: Uint8ClampedArray, w: number, h: number, tw: number) {
  const k = w / tw;
  const th = Math.max(1, Math.round(h / k));
  const out = new Uint8ClampedArray(tw * th * 4);
  for (let y = 0; y < th; y++)
    for (let x = 0; x < tw; x++) {
      let sum = 0;
      let n = 0;
      for (let yy = Math.floor(y * k); yy < Math.min(h, Math.floor((y + 1) * k)); yy++)
        for (let xx = Math.floor(x * k); xx < Math.min(w, Math.floor((x + 1) * k)); xx++) {
          const i = (yy * w + xx) * 4;
          sum += (data[i] + data[i + 1] + data[i + 2]) / 3;
          n++;
        }
      const v = n ? sum / n : 255;
      const o = (y * tw + x) * 4;
      out[o] = out[o + 1] = out[o + 2] = v;
      out[o + 3] = 255;
    }
  return { data: out, width: tw, height: th };
}

/**
 * PNG（バイト列）を jsQR でデコードする。アプリの描画とは独立に Node 側で確かめる。
 * jsQR は高解像度の丸ドットなどが苦手なので、原寸 → 縮小（スマホのカメラで写したくらいの解像度）の順に試す
 */
export function decodePng(buf: Buffer | Uint8Array): string | null {
  const png = PNG.sync.read(Buffer.from(buf));
  // 透明部分は白の上に置いたものとして扱う
  const data = new Uint8ClampedArray(png.width * png.height * 4);
  for (let i = 0; i < png.width * png.height; i++) {
    const a = png.data[i * 4 + 3] / 255;
    for (let k = 0; k < 3; k++) data[i * 4 + k] = Math.round(png.data[i * 4 + k] * a + 255 * (1 - a));
    data[i * 4 + 3] = 255;
  }
  const first = decodeImageData({ data, width: png.width, height: png.height });
  if (first) return first.text;
  for (const tw of [480, 400, 320, 280, 240, 200]) {
    if (tw >= png.width) continue;
    const r = decodeImageData(shrink(data, png.width, png.height, tw));
    if (r) return r.text;
  }
  return null;
}

export function pngSize(buf: Buffer | Uint8Array) {
  const png = PNG.sync.read(Buffer.from(buf));
  return { width: png.width, height: png.height };
}

/** テスト用の QR コード画像（PNG）を Node で作る（アプリを通さない） */
export function makeQrPng(text: string, opts: { cell?: number; margin?: number; ecc?: Ecc; pad?: number } = {}): Buffer {
  const cell = opts.cell ?? 6;
  const margin = opts.margin ?? 4;
  const pad = opts.pad ?? 0;
  const m = makeMatrix(text, opts.ecc ?? 'M');
  const W = (m.size + margin * 2) * cell + pad * 2;
  const png = new PNG({ width: W, height: W });
  png.data.fill(255);
  for (let r = 0; r < m.size; r++)
    for (let c = 0; c < m.size; c++)
      if (m.dark[r * m.size + c])
        for (let y = 0; y < cell; y++)
          for (let x = 0; x < cell; x++) {
            const i = ((pad + (r + margin) * cell + y) * W + pad + (c + margin) * cell + x) * 4;
            png.data[i] = png.data[i + 1] = png.data[i + 2] = 0;
          }
  return PNG.sync.write(png);
}

export async function downloadBytes(d: Download): Promise<Buffer> {
  return readFileSync((await d.path())!);
}

/** クリックしてダウンロードされたファイルの中身 */
export async function clickDownload(page: Page, name: string | RegExp): Promise<{ bytes: Buffer; filename: string }> {
  const [d] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name }).click()]);
  return { bytes: await downloadBytes(d), filename: d.suggestedFilename() };
}

/** 作る: 種類を選ぶ */
export async function pickKind(page: Page, label: string) {
  await page.getByRole('radio', { name: new RegExp(label) }).click();
  await expect(page.getByRole('radio', { name: new RegExp(label) })).toHaveAttribute('aria-checked', 'true');
}

export async function expectVerifyOk(page: Page) {
  await expect(page.getByTestId('verify')).toHaveAttribute('data-status', 'ok', { timeout: 10_000 });
}

/** デザインの項目を開く */
export async function openSection(page: Page, title: string) {
  const sec = page.locator('details.dsec', { has: page.locator('summary', { hasText: title }) });
  if (!(await sec.evaluate((d) => (d as HTMLDetailsElement).open))) await sec.locator('summary').click();
  return sec;
}

/** PDF の中の画像（FlateDecode の RGB）を取り出してデコードする */
export function pdfInfo(pdf: Buffer) {
  const text = pdf.toString('latin1');
  const pages = Number(/\/Type \/Pages \/Kids \[[^\]]*\] \/Count (\d+)/.exec(text)?.[1] ?? 0);
  const draws = (text.match(/ Do Q/g) ?? []).length;
  const images: { width: number; height: number; rgb: Buffer }[] = [];
  const re = /\/Subtype \/Image \/Width (\d+) \/Height (\d+) [^>]*\/Length (\d+) >>\nstream\n/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    const start = m.index + m[0].length;
    images.push({ width: +m[1], height: +m[2], rgb: inflateSync(pdf.subarray(start, start + Number(m[3]))) });
  }
  return { pages, draws, images, text };
}

export function decodeRgb(img: { width: number; height: number; rgb: Buffer }): string | null {
  const n = img.width * img.height;
  const data = new Uint8ClampedArray(n * 4);
  for (let i = 0; i < n; i++) {
    data[i * 4] = img.rgb[i * 3];
    data[i * 4 + 1] = img.rgb[i * 3 + 1];
    data[i * 4 + 2] = img.rgb[i * 3 + 2];
    data[i * 4 + 3] = 255;
  }
  const r = decodeImageData({ data, width: img.width, height: img.height });
  if (r || img.width <= 480) return r?.text ?? null;
  return decodeImageData(shrink(data, img.width, img.height, 400))?.text ?? null;
}

/** SVG をブラウザで画像として描いて PNG にし、デコードする */
export async function decodeSvg(page: Page, svg: string, px = 600): Promise<string | null> {
  const p2 = await page.context().newPage();
  await p2.setViewportSize({ width: px + 40, height: px + 200 });
  await p2.setContent(`<body style="margin:0;background:#fff"><img id="i" style="width:${px}px;display:block" src="data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}"></body>`);
  await p2.locator('#i').evaluate((i: HTMLImageElement) => i.decode());
  const shot = await p2.locator('#i').screenshot();
  if (process.env.DUMP_SVG) (await import('node:fs')).writeFileSync(process.env.DUMP_SVG, shot);
  await p2.close();
  return decodePng(shot);
}
