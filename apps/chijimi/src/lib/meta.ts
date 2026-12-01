/**
 * 画像のメタデータ（EXIF など）を読む・消す・書き戻す。依存ライブラリなし。
 * - JPEG のセグメントを分解し、EXIF（APP1）の中身を読む（カメラ・日時・位置情報など）
 * - 書き出した JPEG に、元の EXIF を「向き=1・サムネイルなし（・位置情報なし）」にして戻す
 * - 印刷用の解像度（dpi）を JPEG（JFIF）と PNG（pHYs）に書き込む
 */
import { crc32 } from './zip.ts';

export type Segment = { marker: number; start: number; end: number };

/** JPEG を SOS（画像データの開始）までのセグメントに分ける。JPEG でなければ null */
export function jpegSegments(b: Uint8Array): Segment[] | null {
  if (b.length < 4 || b[0] !== 0xff || b[1] !== 0xd8) return null;
  const segs: Segment[] = [];
  let p = 2;
  while (p + 4 <= b.length) {
    if (b[p] !== 0xff) return segs;
    const marker = b[p + 1];
    if (marker === 0xff) {
      p++;
      continue;
    }
    if (marker === 0xda || marker === 0xd9) {
      segs.push({ marker, start: p, end: b.length });
      return segs;
    }
    const len = (b[p + 2] << 8) | b[p + 3];
    const end = p + 2 + len;
    if (len < 2 || end > b.length) return segs;
    segs.push({ marker, start: p, end });
    p = end;
  }
  return segs;
}

const isExifApp1 = (b: Uint8Array, s: Segment) =>
  s.marker === 0xe1 && b[s.start + 4] === 0x45 && b[s.start + 5] === 0x78 && b[s.start + 6] === 0x69 && b[s.start + 7] === 0x66 && b[s.start + 8] === 0 && b[s.start + 9] === 0;

/** EXIF の APP1 セグメント（FFE1 から）を取り出す */
export function extractExif(b: Uint8Array): Uint8Array | null {
  const segs = jpegSegments(b);
  const s = segs?.find((x) => isExifApp1(b, x));
  return s ? b.slice(s.start, s.end) : null;
}

/** EXIF・XMP・コメントなどのメタデータを取り除いた JPEG（画像データはそのまま） */
export function stripJpegMeta(b: Uint8Array): Uint8Array {
  const segs = jpegSegments(b);
  if (!segs) return b;
  // APP1（EXIF・XMP）・APP3〜APP15・COM を除く。APP0（JFIF）・APP2（ICC カラープロファイル）は残す
  const drop = (m: number) => m === 0xe1 || (m >= 0xe3 && m <= 0xef) || m === 0xfe;
  const keep = segs.filter((s) => !drop(s.marker));
  const parts = [b.subarray(0, 2), ...keep.map((s) => b.subarray(s.start, s.end))];
  return concat(parts);
}

function concat(parts: Uint8Array[]): Uint8Array {
  const out = new Uint8Array(parts.reduce((a, p) => a + p.length, 0));
  let o = 0;
  for (const p of parts) {
    out.set(p, o);
    o += p.length;
  }
  return out;
}

/** APP0（JFIF）の直後、無ければ SOI の直後に APP1 を入れる */
export function insertApp1(jpeg: Uint8Array, app1: Uint8Array): Uint8Array {
  const segs = jpegSegments(jpeg);
  if (!segs) return jpeg;
  const cleaned = stripJpegMeta(jpeg);
  const segs2 = jpegSegments(cleaned)!;
  const app0 = segs2.find((s) => s.marker === 0xe0 && s.start === 2);
  const at = app0 ? app0.end : 2;
  return concat([cleaned.subarray(0, at), app1, cleaned.subarray(at)]);
}

// ---- TIFF（EXIF の中身） ----

type Tiff = { v: DataView; le: boolean; base: number; len: number };

function tiffOf(app1: Uint8Array): Tiff | null {
  // FFE1 len(2) "Exif\0\0" → TIFF ヘッダは 10 バイト目から
  const base = 10;
  if (app1.length < base + 8) return null;
  const v = new DataView(app1.buffer, app1.byteOffset, app1.byteLength);
  const bo = v.getUint16(base);
  const le = bo === 0x4949;
  if (!le && bo !== 0x4d4d) return null;
  if (v.getUint16(base + 2, le) !== 42) return null;
  return { v, le, base, len: app1.length };
}

type Entry = { tag: number; type: number; count: number; at: number };

const TYPE_SIZE: Record<number, number> = { 1: 1, 2: 1, 3: 2, 4: 4, 5: 8, 7: 1, 9: 4, 10: 8 };

function ifdEntries(t: Tiff, off: number): { entries: Entry[]; next: number; nextAt: number } | null {
  const p = t.base + off;
  if (off <= 0 || p + 2 > t.len) return null;
  const n = t.v.getUint16(p, t.le);
  if (p + 2 + n * 12 + 4 > t.len) return null;
  const entries: Entry[] = [];
  for (let i = 0; i < n; i++) {
    const at = p + 2 + i * 12;
    entries.push({ tag: t.v.getUint16(at, t.le), type: t.v.getUint16(at + 2, t.le), count: t.v.getUint32(at + 4, t.le), at });
  }
  const nextAt = p + 2 + n * 12;
  return { entries, next: t.v.getUint32(nextAt, t.le), nextAt };
}

/** 値の置き場所（4 バイト以下はエントリの中、超えるとオフセット先） */
function valueAt(t: Tiff, e: Entry): { at: number; size: number } {
  const size = (TYPE_SIZE[e.type] ?? 1) * e.count;
  if (size <= 4) return { at: e.at + 8, size };
  return { at: t.base + t.v.getUint32(e.at + 8, t.le), size };
}

function readAscii(t: Tiff, e: Entry): string {
  const { at, size } = valueAt(t, e);
  if (at + size > t.len) return '';
  let s = '';
  for (let i = 0; i < size; i++) {
    const c = t.v.getUint8(at + i);
    if (c === 0) break;
    s += String.fromCharCode(c);
  }
  return s.trim();
}

function readShort(t: Tiff, e: Entry): number {
  return e.type === 3 ? t.v.getUint16(e.at + 8, t.le) : t.v.getUint32(e.at + 8, t.le);
}

function readRationals(t: Tiff, e: Entry): number[] {
  const { at } = valueAt(t, e);
  const out: number[] = [];
  for (let i = 0; i < e.count; i++) {
    const p = at + i * 8;
    if (p + 8 > t.len) break;
    const num = t.v.getUint32(p, t.le);
    const den = t.v.getUint32(p + 4, t.le);
    out.push(den ? num / den : 0);
  }
  return out;
}

export type ExifSummary = {
  make?: string;
  model?: string;
  date?: string;
  software?: string;
  artist?: string;
  orientation?: number;
  gps?: { lat: number; lon: number } | null;
  /** GPS の IFD があるか（座標が読めなくても位置情報ありとみなす） */
  hasGps: boolean;
  /** 読めたタグの数 */
  tags: number;
};

/** EXIF の APP1 から、利用者に見せる要約を作る */
export function readExif(app1: Uint8Array): ExifSummary | null {
  const t = tiffOf(app1);
  if (!t) return null;
  const ifd0 = ifdEntries(t, t.v.getUint32(t.base + 4, t.le));
  if (!ifd0) return null;
  const s: ExifSummary = { hasGps: false, gps: null, tags: ifd0.entries.length };
  let exifOff = 0;
  let gpsOff = 0;
  for (const e of ifd0.entries) {
    if (e.tag === 0x010f) s.make = readAscii(t, e);
    else if (e.tag === 0x0110) s.model = readAscii(t, e);
    else if (e.tag === 0x0132) s.date = readAscii(t, e);
    else if (e.tag === 0x0131) s.software = readAscii(t, e);
    else if (e.tag === 0x013b) s.artist = readAscii(t, e);
    else if (e.tag === 0x0112) s.orientation = readShort(t, e);
    else if (e.tag === 0x8769) exifOff = t.v.getUint32(e.at + 8, t.le);
    else if (e.tag === 0x8825) gpsOff = t.v.getUint32(e.at + 8, t.le);
  }
  if (exifOff) {
    const ex = ifdEntries(t, exifOff);
    if (ex) {
      s.tags += ex.entries.length;
      const dto = ex.entries.find((e) => e.tag === 0x9003);
      if (dto) s.date = readAscii(t, dto);
    }
  }
  if (gpsOff) {
    const g = ifdEntries(t, gpsOff);
    if (g && g.entries.length) {
      s.hasGps = true;
      s.tags += g.entries.length;
      const get = (tag: number) => g.entries.find((e) => e.tag === tag);
      const latR = get(1);
      const lat = get(2);
      const lonR = get(3);
      const lon = get(4);
      if (lat && lon && lat.type === 5 && lon.type === 5) {
        const dms = (r: number[]) => (r[0] ?? 0) + (r[1] ?? 0) / 60 + (r[2] ?? 0) / 3600;
        let la = dms(readRationals(t, lat));
        let lo = dms(readRationals(t, lon));
        if (latR && readAscii(t, latR) === 'S') la = -la;
        if (lonR && readAscii(t, lonR) === 'W') lo = -lo;
        if (la || lo) s.gps = { lat: Math.round(la * 1e5) / 1e5, lon: Math.round(lo * 1e5) / 1e5 };
      }
    }
  }
  return s;
}

/**
 * 書き出した画像に戻すための EXIF を作る（コピーを書き換える）。
 * - 向き（Orientation）は 1 に（回転は画像に反映ずみ）
 * - サムネイル（IFD1）は外す（切り抜く前の画像が残るため）
 * - dropGps なら位置情報の IFD を空にし、値も 0 で消す
 */
export function sanitizeExif(app1: Uint8Array, dropGps: boolean): Uint8Array {
  const out = app1.slice();
  const t = tiffOf(out);
  if (!t) return out;
  const ifd0 = ifdEntries(t, t.v.getUint32(t.base + 4, t.le));
  if (!ifd0) return out;
  t.v.setUint32(ifd0.nextAt, 0, t.le);
  for (const e of ifd0.entries) {
    if (e.tag === 0x0112) {
      if (e.type === 3) t.v.setUint16(e.at + 8, 1, t.le);
      else t.v.setUint32(e.at + 8, 1, t.le);
    }
    if (e.tag === 0x8825 && dropGps) {
      const g = ifdEntries(t, t.v.getUint32(e.at + 8, t.le));
      if (g) {
        for (const ge of g.entries) {
          const { at, size } = valueAt(t, ge);
          if (at + size <= t.len) out.fill(0, at, at + size);
          out.fill(0, ge.at, ge.at + 12);
        }
        if (g.entries.length) t.v.setUint16(g.entries[0].at - 2, 0, t.le);
      }
    }
  }
  return out;
}

/** JPEG の解像度（JFIF の密度）を dpi で書き込む */
export function setJpegDpi(jpeg: Uint8Array, dpi: number): Uint8Array {
  const segs = jpegSegments(jpeg);
  if (!segs) return jpeg;
  const d = Math.max(1, Math.min(65535, Math.round(dpi)));
  const first = segs[0];
  const isJfif = first && first.marker === 0xe0 && String.fromCharCode(...jpeg.subarray(first.start + 4, first.start + 9)) === 'JFIF\0';
  if (isJfif) {
    const out = jpeg.slice();
    const p = first.start + 4 + 7; // 'JFIF\0' + version(2)
    out[p] = 1; // dots per inch
    out[p + 1] = d >> 8;
    out[p + 2] = d & 0xff;
    out[p + 3] = d >> 8;
    out[p + 4] = d & 0xff;
    return out;
  }
  const app0 = new Uint8Array([0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 1, d >> 8, d & 0xff, d >> 8, d & 0xff, 0, 0]);
  return concat([jpeg.subarray(0, 2), app0, jpeg.subarray(2)]);
}

/** JPEG の解像度（dpi）。単位が dpi でなければ null */
export function getJpegDpi(jpeg: Uint8Array): number | null {
  const segs = jpegSegments(jpeg);
  const f = segs?.[0];
  if (!f || f.marker !== 0xe0) return null;
  const p = f.start + 11;
  return jpeg[p] === 1 ? (jpeg[p + 1] << 8) | jpeg[p + 2] : null;
}

/** PNG のチャンクに分ける */
export function pngChunks(b: Uint8Array): Array<{ type: string; start: number; end: number }> | null {
  if (b.length < 8 || b[0] !== 0x89 || b[1] !== 0x50) return null;
  const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
  const out: Array<{ type: string; start: number; end: number }> = [];
  let p = 8;
  while (p + 12 <= b.length) {
    const len = v.getUint32(p);
    const type = String.fromCharCode(...b.subarray(p + 4, p + 8));
    const end = p + 12 + len;
    if (end > b.length) break;
    out.push({ type, start: p, end });
    p = end;
    if (type === 'IEND') break;
  }
  return out;
}

/** PNG に解像度（pHYs）を書き込む */
export function setPngDpi(png: Uint8Array, dpi: number): Uint8Array {
  const chunks = pngChunks(png);
  if (!chunks || chunks[0]?.type !== 'IHDR') return png;
  const ppm = Math.round(dpi / 0.0254);
  const c = new Uint8Array(21);
  const v = new DataView(c.buffer);
  v.setUint32(0, 9);
  c.set([0x70, 0x48, 0x59, 0x73], 4); // pHYs
  v.setUint32(8, ppm);
  v.setUint32(12, ppm);
  c[16] = 1; // meter
  v.setUint32(17, crc32(c.subarray(4, 17)));
  const rest = chunks.slice(1).filter((x) => x.type !== 'pHYs');
  return concat([png.subarray(0, chunks[0].end), c, ...rest.map((x) => png.subarray(x.start, x.end))]);
}

export function getPngDpi(png: Uint8Array): number | null {
  const ch = pngChunks(png)?.find((x) => x.type === 'pHYs');
  if (!ch) return null;
  const v = new DataView(png.buffer, png.byteOffset, png.byteLength);
  if (png[ch.start + 16] !== 1) return null;
  return Math.round(v.getUint32(ch.start + 8) * 0.0254);
}

/** PNG・WebP にメタデータ（EXIF・テキスト）があるか */
export function hasOtherMeta(b: Uint8Array): boolean {
  const ch = pngChunks(b);
  if (ch) return ch.some((x) => x.type === 'eXIf' || x.type === 'tEXt' || x.type === 'iTXt' || x.type === 'zTXt');
  const s = (o: number, n: number) => String.fromCharCode(...b.subarray(o, o + n));
  if (s(0, 4) === 'RIFF' && s(8, 4) === 'WEBP') {
    let p = 12;
    const v = new DataView(b.buffer, b.byteOffset, b.byteLength);
    while (p + 8 <= b.length) {
      const id = s(p, 4);
      if (id === 'EXIF' || id === 'XMP ') return true;
      p += 8 + v.getUint32(p + 4, true) + (v.getUint32(p + 4, true) & 1);
    }
  }
  return false;
}
