/**
 * PDF を組み立てる（pdf-lib）。Web Worker でもメインスレッドでも動く。
 * 入力はこの端末の中の Blob だけ。外部とは通信しない。
 */
import {
  PDFDocument,
  PDFName,
  PDFNumber,
  PDFRawStream,
  PDFArray,
  PDFDict,
  StandardFonts,
  EncryptedPDFError,
  degrees,
  rgb,
  decodePDFRawStream,
  type PDFFont,
  type PDFImage,
  type PDFPage,
  type PDFRef,
} from 'pdf-lib';
import { layoutImages } from '../lib/paper.ts';
import { centeredCorner, numberAnchor, planNumbers, textAngle, visualSize, visualToUser, type Box } from '../lib/place.ts';
import type { BuildJob, BuildResult, CompressStats, Finish, Inspect, OutPage, Progress, Source } from './types.ts';

type OnProgress = (p: Progress) => void;

const LOAD = { updateMetadata: false, throwOnInvalidObject: false } as const;

/** 読み込んだ元の PDF（同じ Worker の中で使い回す） */
const docCache = new Map<string, Promise<PDFDocument>>();

async function loadSource(s: Source): Promise<PDFDocument> {
  let p = docCache.get(s.id);
  if (!p) {
    p = s.blob.arrayBuffer().then((b) => PDFDocument.load(b, LOAD));
    docCache.set(s.id, p);
    p.catch(() => docCache.delete(s.id));
  }
  return p;
}

export function forget(id: string) {
  docCache.delete(id);
}

const str = (v: string | undefined) => (v ?? '').trim();

export async function inspect(s: Source): Promise<Inspect> {
  try {
    const doc = await loadSource(s);
    const pages = doc.getPages().map((p) => {
      const b = p.getCropBox();
      return { w: b.width, h: b.height, rot: (((p.getRotation().angle % 360) + 360) % 360) };
    });
    if (pages.length === 0) return { ok: false, error: 'ページがない PDF です' };
    return {
      ok: true,
      encrypted: false,
      pageCount: pages.length,
      pages,
      meta: { title: str(doc.getTitle()), author: str(doc.getAuthor()), subject: str(doc.getSubject()), keywords: str(doc.getKeywords()) },
    };
  } catch (e) {
    docCache.delete(s.id);
    if (e instanceof EncryptedPDFError || /encrypt/i.test(String((e as Error)?.message))) return { ok: true, encrypted: true };
    return { ok: false, error: 'PDF を読み込めませんでした（壊れているか、対応していない形式です）' };
  }
}

/** 画像（JPEG/PNG）を埋めこむ。同じ出力の中では 1 回だけ */
async function embedImage(out: PDFDocument, s: Source, cache: Map<string, PDFImage>): Promise<PDFImage> {
  const hit = cache.get(s.id);
  if (hit) return hit;
  const bytes = new Uint8Array(await s.blob.arrayBuffer());
  const img = s.mime === 'image/png' ? await out.embedPng(bytes) : await out.embedJpg(bytes);
  cache.set(s.id, img);
  return img;
}

/** ページの並びを出力の PDF に足す。画像は layout に従って用紙に並べる */
async function addPages(out: PDFDocument, pages: OutPage[], job: BuildJob, srcs: Map<string, Source>, imgCache: Map<string, PDFImage>, tick: () => void) {
  let i = 0;
  while (i < pages.length) {
    const p = pages[i];
    if (p.kind === 'pdf') {
      const src = srcs.get(p.src);
      if (!src) throw new Error('SOURCE_MISSING');
      const doc = await loadSource(src);
      // 同じファイルから続くページはまとめてコピーする（共有リソースを 1 回で済ませる）
      const run: Extract<OutPage, { kind: 'pdf' }>[] = [p];
      while (i + run.length < pages.length) {
        const q = pages[i + run.length];
        if (q.kind !== 'pdf' || q.src !== p.src) break;
        run.push(q);
      }
      const copied = await out.copyPages(
        doc,
        run.map((r) => r.index),
      );
      copied.forEach((cp, k) => {
        const base = cp.getRotation().angle;
        cp.setRotation(degrees((((base + run[k].rot) % 360) + 360) % 360));
        out.addPage(cp);
        tick();
      });
      i += run.length;
    } else if (p.kind === 'blank') {
      const pg = out.addPage([p.w, p.h]);
      if (p.rot) pg.setRotation(degrees(p.rot));
      tick();
      i++;
    } else {
      // 続く画像をまとめて配置
      const run: Extract<OutPage, { kind: 'image' }>[] = [];
      while (i + run.length < pages.length && pages[i + run.length].kind === 'image') run.push(pages[i + run.length] as Extract<OutPage, { kind: 'image' }>);
      const dims = run.map((r) => {
        const s = srcs.get(r.src)!;
        return { w: s.w ?? 1, h: s.h ?? 1 };
      });
      for (const sheet of layoutImages(dims, job.layout)) {
        const pg = out.addPage(sheet.size);
        for (const it of sheet.items) {
          const img = await embedImage(out, srcs.get(run[it.index].src)!, imgCache);
          pg.drawImage(img, { x: it.rect.x, y: it.rect.y, width: it.rect.w, height: it.rect.h });
          tick();
        }
        const rot = run[sheet.items[0].index].rot;
        if (rot) pg.setRotation(degrees(rot));
      }
      i += run.length;
    }
  }
}

function boxOf(page: PDFPage): Box {
  const b = page.getCropBox();
  return { x: b.x, y: b.y, w: b.width, h: b.height };
}

function stampNumbers(out: PDFDocument, font: PDFFont, n: NonNullable<Finish['numbers']>) {
  const pages = out.getPages();
  const plan = planNumbers(pages.length, { start: n.start, skipFirst: n.skipFirst, countSkipped: n.countSkipped, format: n.format });
  const margin = n.margin * (72 / 25.4);
  for (const { index, text } of plan) {
    const page = pages[index];
    const box = boxOf(page);
    const r = (((page.getRotation().angle % 360) + 360) % 360);
    const [vw, vh] = visualSize(box, r);
    const tw = font.widthOfTextAtSize(text, n.size);
    const th = font.heightAtSize(n.size, { descender: false });
    const [vx, vy] = numberAnchor(vw, vh, n.pos, tw, th, margin);
    const [x, y] = visualToUser(box, r, vx, vy);
    page.drawText(text, { x, y, size: n.size, font, color: rgb(0.13, 0.13, 0.13), rotate: degrees(textAngle(r)) });
  }
}

async function stampWatermark(out: PDFDocument, wm: NonNullable<Finish['watermark']>) {
  const img = await out.embedPng(wm.png);
  for (const page of out.getPages()) {
    const box = boxOf(page);
    const r = (((page.getRotation().angle % 360) + 360) % 360);
    const [vw, vh] = visualSize(box, r);
    const a = (wm.angle * Math.PI) / 180;
    // 傾けた透かしが見た目のページに収まる大きさにする
    const bw = Math.abs(wm.w * Math.cos(a)) + Math.abs(wm.h * Math.sin(a));
    const bh = Math.abs(wm.w * Math.sin(a)) + Math.abs(wm.h * Math.cos(a));
    const s = Math.min(1, (vw * 0.92) / bw, (vh * 0.92) / bh);
    const w = wm.w * s;
    const h = wm.h * s;
    const centers: [number, number][] = [];
    if (wm.tile) {
      const stepX = Math.max(bw * s * 1.15, 60);
      const stepY = Math.max(bh * s * 1.6, 60);
      for (let cy = stepY / 2; cy < vh + stepY / 2; cy += stepY) {
        const row = Math.round(cy / stepY);
        for (let cx = (row % 2 ? stepX / 2 : 0) + stepX / 2; cx < vw + stepX / 2; cx += stepX) centers.push([cx, cy]);
      }
    } else centers.push([vw / 2, vh / 2]);
    for (const [cx, cy] of centers) {
      const [vx, vy] = centeredCorner(cx, cy, w, h, wm.angle);
      const [x, y] = visualToUser(box, r, vx, vy);
      page.drawImage(img, { x, y, width: w, height: h, rotate: degrees(r + wm.angle), opacity: wm.opacity });
    }
  }
}

function applyMeta(out: PDFDocument, m: Finish['meta']) {
  if (m.strip) {
    // 情報辞書を作らない（作成ソフト・日時も入れない）
    out.context.trailerInfo.Info = undefined;
    return;
  }
  const now = new Date();
  if (m.title) out.setTitle(m.title, { showInWindowTitleBar: true });
  if (m.author) out.setAuthor(m.author);
  if (m.subject) out.setSubject(m.subject);
  if (m.keywords) out.setKeywords(m.keywords.split(/[,、\s]+/).filter(Boolean));
  out.setProducer('Tojiru');
  out.setCreationDate(now);
  out.setModificationDate(now);
}

// ---- 軽量化（画像の再圧縮） ----

const nameOf = (v: unknown) => (v instanceof PDFName ? v.asString() : undefined);

function canvas(w: number, h: number): OffscreenCanvas | HTMLCanvasElement {
  if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h);
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c;
}

async function toJpeg(c: OffscreenCanvas | HTMLCanvasElement, quality: number): Promise<Uint8Array> {
  const blob =
    'convertToBlob' in c
      ? await c.convertToBlob({ type: 'image/jpeg', quality })
      : await new Promise<Blob>((res, rej) => (c as HTMLCanvasElement).toBlob((b) => (b ? res(b) : rej(new Error('toBlob'))), 'image/jpeg', quality));
  return new Uint8Array(await blob.arrayBuffer());
}

/** 色空間の成分数（RGB=3・グレー=1・それ以外は 0＝対象外） */
function components(dict: PDFDict, out: PDFDocument): number {
  let cs = dict.lookup(PDFName.of('ColorSpace'));
  const n = nameOf(cs);
  if (n === '/DeviceRGB') return 3;
  if (n === '/DeviceGray') return 1;
  if (cs instanceof PDFArray && nameOf(cs.lookup(0)) === '/ICCBased') {
    cs = cs.lookup(1);
    const icc = cs instanceof PDFRawStream ? cs.dict : cs instanceof PDFDict ? cs : undefined;
    const num = icc?.lookup(PDFName.of('N'));
    const v = num instanceof PDFNumber ? num.asNumber() : 0;
    return v === 3 || v === 1 ? v : 0;
  }
  void out;
  return 0;
}

export async function compressImages(out: PDFDocument, o: { quality: number; maxSide: number }, onImage?: (done: number, total: number) => void): Promise<CompressStats> {
  const stats: CompressStats = { images: 0, recompressed: 0, before: 0, after: 0 };
  const targets: [PDFRef, PDFRawStream][] = [];
  for (const [ref, obj] of out.context.enumerateIndirectObjects()) {
    if (!(obj instanceof PDFRawStream)) continue;
    if (nameOf(obj.dict.lookup(PDFName.of('Subtype'))) !== '/Image') continue;
    stats.images++;
    targets.push([ref, obj]);
  }
  let done = 0;
  for (const [ref, obj] of targets) {
    onImage?.(done++, targets.length);
    const d = obj.dict;
    const get = (k: string) => d.lookup(PDFName.of(k));
    const w = (get('Width') as PDFNumber | undefined)?.asNumber?.() ?? 0;
    const h = (get('Height') as PDFNumber | undefined)?.asNumber?.() ?? 0;
    const bpc = (get('BitsPerComponent') as PDFNumber | undefined)?.asNumber?.() ?? 0;
    if (!w || !h || bpc !== 8 || get('ImageMask') || get('Decode') || get('Mask')) continue;
    let filter = get('Filter');
    if (filter instanceof PDFArray && filter.size() === 1) filter = filter.lookup(0);
    const f = nameOf(filter);
    const comps = components(d, out);
    if (!comps) continue; // CMYK・特色などは色が変わるおそれがあるので触らない
    if (w * h < 64 * 64) continue;
    const before = obj.contents.length;
    let bitmap: ImageBitmap | undefined;
    const scale = Math.min(1, o.maxSide / Math.max(w, h));
    const nw = Math.max(1, Math.round(w * scale));
    const nh = Math.max(1, Math.round(h * scale));
    try {
      if (f === '/DCTDecode') {
        bitmap = await createImageBitmap(new Blob([obj.contents as Uint8Array<ArrayBuffer>], { type: 'image/jpeg' }), { imageOrientation: 'none', resizeWidth: nw, resizeHeight: nh, resizeQuality: 'high' } as ImageBitmapOptions);
      } else if (f === '/FlateDecode' && !get('DecodeParms')) {
        const raw = decodePDFRawStream(obj).decode();
        if (raw.length < w * h * comps) continue;
        const rgba = new Uint8ClampedArray(w * h * 4);
        for (let i = 0, j = 0; i < w * h; i++, j += comps) {
          rgba[i * 4] = raw[j];
          rgba[i * 4 + 1] = raw[comps === 3 ? j + 1 : j];
          rgba[i * 4 + 2] = raw[comps === 3 ? j + 2 : j];
          rgba[i * 4 + 3] = 255;
        }
        bitmap = await createImageBitmap(new ImageData(rgba, w, h), { resizeWidth: nw, resizeHeight: nh, resizeQuality: 'high' });
      } else continue;
    } catch {
      continue; // 読めない画像はそのまま
    }
    const c = canvas(nw, nh);
    const ctx = c.getContext('2d') as OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, nw, nh);
    ctx.drawImage(bitmap, 0, 0, nw, nh);
    bitmap.close();
    const jpg = await toJpeg(c, o.quality);
    // 1 割以上小さくならないなら元のまま
    if (jpg.length >= before * 0.9) continue;
    const nd = out.context.obj({
      Type: 'XObject',
      Subtype: 'Image',
      Width: nw,
      Height: nh,
      ColorSpace: 'DeviceRGB',
      BitsPerComponent: 8,
      Filter: 'DCTDecode',
      Length: jpg.length,
    });
    for (const k of ['SMask', 'Intent', 'Interpolate', 'OC']) {
      const v = d.get(PDFName.of(k));
      if (v) nd.set(PDFName.of(k), v);
    }
    out.context.assign(ref, PDFRawStream.of(nd, jpg));
    stats.recompressed++;
    stats.before += before;
    stats.after += jpg.length;
  }
  return stats;
}

/** 出力を作る。parts ごとに 1 つの PDF */
export async function build(job: BuildJob, onProgress?: OnProgress): Promise<BuildResult> {
  const srcs = new Map(job.sources.map((s) => [s.id, s]));
  const total = job.parts.reduce((a, p) => a + p.pages.length, 0);
  let done = 0;
  let last = 0;
  const report = (label: string, force = false) => {
    const now = Date.now();
    if (force || now - last > 80) {
      last = now;
      onProgress?.({ done, total, label });
    }
  };
  const result: BuildResult = { parts: [] };
  const stats: CompressStats = { images: 0, recompressed: 0, before: 0, after: 0 };
  report('ページを組み立てています', true);
  let font: PDFFont | undefined;
  for (const part of job.parts) {
    const out = await PDFDocument.create({ updateMetadata: false });
    const imgCache = new Map<string, PDFImage>();
    await addPages(out, part.pages, job, srcs, imgCache, () => {
      done++;
      report('ページを組み立てています');
    });
    const f = job.finish;
    if (f.numbers?.on) {
      font = await out.embedFont(StandardFonts.Helvetica);
      stampNumbers(out, font, f.numbers);
    }
    if (f.watermark) await stampWatermark(out, f.watermark);
    if (f.compress) {
      const s = await compressImages(out, f.compress, (d, t) => onProgress?.({ done: d, total: t, label: '画像を圧縮しています' }));
      stats.images += s.images;
      stats.recompressed += s.recompressed;
      stats.before += s.before;
      stats.after += s.after;
    }
    applyMeta(out, f.meta);
    report('PDF を書き出しています', true);
    const bytes = await out.save({ useObjectStreams: true });
    result.parts.push({ name: part.name, bytes, pageCount: out.getPageCount() });
  }
  if (job.finish.compress) result.stats = stats;
  onProgress?.({ done: total, total, label: '完了' });
  return result;
}
