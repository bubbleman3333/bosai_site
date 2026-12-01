/**
 * 画像処理の本体。Web Worker（OffscreenCanvas）でも、メインスレッド（HTMLCanvasElement）でも同じコードで動く。
 * 画像はどこにも送信しない。HEIC のデコーダーだけ、必要になったときに同じサイトから読み込む。
 */
import { EXT, isLossy, keepsAlpha, resolveFormat, sniff, type Mime, type OutFormat } from '../lib/format.ts';
import { insertApp1, sanitizeExif, setJpegDpi, setPngDpi } from '../lib/meta.ts';
import type { MetaMode } from '../lib/settings.ts';
import { makePlan, type Crop, type Orient, type Plan, type Resize } from '../lib/size.ts';
import { searchTarget } from '../lib/target.ts';

export type AnyCanvas = OffscreenCanvas | HTMLCanvasElement;
export type Ctx2D = OffscreenCanvasRenderingContext2D | CanvasRenderingContext2D;

export type Env = {
  canvas(w: number, h: number): AnyCanvas;
  encode(c: AnyCanvas, mime: Mime, quality: number): Promise<Blob>;
};

export const offscreenEnv: Env = {
  canvas: (w, h) => new OffscreenCanvas(w, h),
  encode: (c, type, quality) => (c as OffscreenCanvas).convertToBlob({ type, quality }),
};

export const domEnv: Env = {
  canvas: (w, h) => {
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    return c;
  },
  encode: (c, type, quality) =>
    new Promise((res, rej) => (c as HTMLCanvasElement).toBlob((b) => (b ? res(b) : rej(new Error('encode failed'))), type, quality)),
};

export type Caps = { encode: Mime[]; worker: boolean };

/** 書き出せる形式を調べる（非対応の形式を指定すると PNG で返ってくるので、type で判定） */
export async function detectCaps(env: Env): Promise<Mime[]> {
  const c = env.canvas(2, 2);
  (c.getContext('2d') as Ctx2D).fillRect(0, 0, 1, 1);
  const out: Mime[] = [];
  for (const m of ['image/jpeg', 'image/png', 'image/webp', 'image/avif'] as Mime[]) {
    try {
      const b = await env.encode(c, m, 0.8);
      if (b.type === m) out.push(m);
    } catch {
      /* 非対応 */
    }
  }
  return out;
}

export type Decoded = { bitmap: ImageBitmap; width: number; height: number; alpha: boolean; mime: string };

async function decodeHeic(buf: ArrayBuffer): Promise<ImageBitmap> {
  const mod = await import('libheif-js/libheif-wasm/libheif-bundle.mjs');
  const lib = await mod.default();
  const images = new lib.HeifDecoder().decode(new Uint8Array(buf));
  if (!images.length) throw new Error('HEIC_EMPTY');
  const img = images[0];
  const w = img.get_width();
  const h = img.get_height();
  const data = new ImageData(w, h);
  await new Promise<void>((res, rej) => img.display(data, (d) => (d ? res() : rej(new Error('HEIC_DECODE')))));
  for (const i of images) i.free?.();
  return createImageBitmap(data);
}

/** 透明な画素があるか（縮小して調べる） */
function detectAlpha(env: Env, bm: ImageBitmap): boolean {
  const s = Math.min(1, 256 / Math.max(bm.width, bm.height));
  const w = Math.max(1, Math.round(bm.width * s));
  const h = Math.max(1, Math.round(bm.height * s));
  const c = env.canvas(w, h);
  const ctx = c.getContext('2d', { willReadFrequently: true }) as Ctx2D;
  ctx.drawImage(bm, 0, 0, w, h);
  const d = ctx.getImageData(0, 0, w, h).data;
  for (let i = 3; i < d.length; i += 4) if (d[i] < 250) return true;
  return false;
}

/** ファイルをデコードする（EXIF の向きは反映する） */
export async function decode(env: Env, file: Blob): Promise<Decoded> {
  const buf = await file.arrayBuffer();
  const mime = sniff(new Uint8Array(buf, 0, Math.min(64, buf.byteLength))) || file.type;
  let bitmap: ImageBitmap;
  if (mime === 'image/heic') bitmap = await decodeHeic(buf);
  else {
    try {
      bitmap = await createImageBitmap(new Blob([buf], { type: mime || file.type }), { imageOrientation: 'from-image' });
    } catch {
      throw new Error(mime === 'image/svg+xml' ? 'SVG_UNSUPPORTED' : 'DECODE');
    }
  }
  const alpha = mime === 'image/jpeg' ? false : detectAlpha(env, bitmap);
  return { bitmap, width: bitmap.width, height: bitmap.height, alpha, mime };
}

/** 一覧と比較・切り抜き用の縮小画像 */
export async function makePreview(env: Env, d: Decoded, maxSide: number): Promise<Blob> {
  const s = Math.min(1, maxSide / Math.max(d.width, d.height));
  const w = Math.max(1, Math.round(d.width * s));
  const h = Math.max(1, Math.round(d.height * s));
  const c = env.canvas(w, h);
  const ctx = c.getContext('2d') as Ctx2D;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(d.bitmap, 0, 0, w, h);
  return env.encode(c, d.alpha ? 'image/png' : 'image/jpeg', 0.9);
}

export type Job = {
  orient: Orient;
  crop: Crop;
  resize: Resize;
  format: OutFormat;
  /** 0〜1 */
  quality: number;
  target: { bytes: number; allowShrink: boolean } | null;
  bg: string;
  meta: MetaMode;
  /** 元の EXIF（JPEG の APP1）。meta が 'all' なら使わない */
  exif: Uint8Array | null;
  /** 元のファイルに消すべきメタデータがない（大きさ・形式が同じで、書き出すと大きくなるなら元のファイルを使ってよい） */
  reusable: boolean;
};

export type Output = {
  blob: Blob;
  width: number;
  height: number;
  mime: Mime;
  ext: string;
  quality: number;
  scale: number;
  /** 目標サイズに収まったか（目標なしは true） */
  ok: boolean;
  tries: number;
  /** メタデータの扱い */
  metaKept: 'none' | 'exif' | 'exif-no-gps';
  dpi: number | null;
  /** 書き出すより元のファイルのほうが小さいので、元のファイルをそのまま使った */
  reused: boolean;
};

/** 切り抜き・縮小・回転・反転して canvas に描く */
export async function render(env: Env, src: ImageBitmap, plan: Plan, o: Orient, fill: string | null): Promise<AnyCanvas> {
  const { out, source } = plan;
  const side = o.rotate === 90 || o.rotate === 270;
  const sw = side ? out.h : out.w;
  const sh = side ? out.w : out.h;
  let piece: ImageBitmap | null = null;
  try {
    // 高品質の縮小（ブラウザの実装を使う）
    piece = await createImageBitmap(src, source.x, source.y, source.w, source.h, { resizeWidth: sw, resizeHeight: sh, resizeQuality: 'high' });
  } catch {
    piece = null;
  }
  const c = env.canvas(out.w, out.h);
  const ctx = c.getContext('2d') as Ctx2D;
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fillRect(0, 0, out.w, out.h);
  }
  ctx.translate(out.w / 2, out.h / 2);
  ctx.scale(o.flipH ? -1 : 1, o.flipV ? -1 : 1);
  ctx.rotate((o.rotate * Math.PI) / 180);
  if (piece) {
    ctx.drawImage(piece, -sw / 2, -sh / 2);
    piece.close();
  } else {
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(src, source.x, source.y, source.w, source.h, -sw / 2, -sh / 2, sw, sh);
  }
  return c;
}

/** 書き出したバイト列に、EXIF（残す設定のとき）と dpi（印刷サイズのとき）を入れる */
async function finish(blob: Blob, mime: Mime, job: Job, dpi: number | null): Promise<{ blob: Blob; metaKept: Output['metaKept'] }> {
  const keepExif = mime === 'image/jpeg' && job.meta !== 'all' && job.exif;
  if (!keepExif && !dpi) return { blob, metaKept: 'none' };
  let b: Uint8Array = new Uint8Array(await blob.arrayBuffer());
  let metaKept: Output['metaKept'] = 'none';
  if (keepExif && job.exif) {
    b = insertApp1(b, sanitizeExif(job.exif, job.meta === 'gps'));
    metaKept = job.meta === 'gps' ? 'exif-no-gps' : 'exif';
  }
  if (dpi && mime === 'image/jpeg') b = setJpegDpi(b, dpi);
  if (dpi && mime === 'image/png') b = setPngDpi(b, dpi);
  return { blob: new Blob([b as BlobPart], { type: mime }), metaKept };
}

/** 1 枚を処理する */
export async function processImage(env: Env, d: Decoded, job: Job, supported: Mime[], original?: Blob): Promise<Output> {
  const mime = resolveFormat(job.format, d.mime, d.alpha, new Set(supported));
  const fill = !keepsAlpha(mime) ? job.bg || '#ffffff' : null;
  const dpi = job.resize.mode === 'print' ? job.resize.dpi : null;
  const canvases = new Map<number, { c: AnyCanvas; plan: Plan }>();
  const draw = async (scale: number) => {
    let hit = canvases.get(scale);
    if (!hit) {
      const plan = makePlan(d.width, d.height, job.orient, job.crop, job.resize, scale);
      hit = { c: await render(env, d.bitmap, plan, job.orient, fill), plan };
      canvases.set(scale, hit);
    }
    return hit;
  };
  const encode = async (q: number, scale: number) => {
    const { c, plan } = await draw(scale);
    const raw = await env.encode(c, mime, q);
    const fin = await finish(raw, mime, job, dpi);
    return { ...fin, size: fin.blob.size, width: plan.out.w, height: plan.out.h };
  };
  let out: Output;
  if (!job.target) {
    const r = await encode(job.quality, 1);
    out = { blob: r.blob, width: r.width, height: r.height, mime, ext: EXT[mime], quality: job.quality, scale: 1, ok: true, tries: 1, metaKept: r.metaKept, dpi, reused: false };
  } else {
    const s = await searchTarget(encode, { target: job.target.bytes, maxQuality: job.quality, allowShrink: job.target.allowShrink && job.resize.mode !== 'print', lossy: isLossy(mime) });
    const r = s.best;
    out = { blob: r.blob, width: r.width, height: r.height, mime, ext: EXT[mime], quality: s.quality, scale: s.scale, ok: s.ok, tries: s.tries, metaKept: r.metaKept, dpi, reused: false };
  }
  // 何も変えずに書き出すと元より大きくなる（PNG の再保存など）ときは、元のファイルをそのまま使う
  const unchanged =
    job.reusable && original && mime === d.mime && out.width === d.width && out.height === d.height && !dpi && job.orient.rotate === 0 && !job.orient.flipH && !job.orient.flipV;
  if (unchanged && original.size <= out.blob.size) {
    const ok = !job.target || original.size <= job.target.bytes;
    return { ...out, blob: new Blob([original], { type: mime }), ok, metaKept: 'none', reused: true };
  }
  return out;
}
