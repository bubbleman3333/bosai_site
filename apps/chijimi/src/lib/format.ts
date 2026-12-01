/** 画像の形式（MIME・拡張子・判定） */

export type OutFormat = 'original' | 'jpeg' | 'png' | 'webp' | 'avif';
export type Mime = 'image/jpeg' | 'image/png' | 'image/webp' | 'image/avif';

export const FORMAT_LABEL: Record<OutFormat, string> = {
  original: '元の形式のまま',
  jpeg: 'JPEG（.jpg）',
  png: 'PNG（.png）',
  webp: 'WebP（.webp）',
  avif: 'AVIF（.avif）',
};

export const MIME: Record<Exclude<OutFormat, 'original'>, Mime> = {
  jpeg: 'image/jpeg',
  png: 'image/png',
  webp: 'image/webp',
  avif: 'image/avif',
};

export const EXT: Record<Mime, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/avif': 'avif',
};

/** 画質で圧縮できる形式（PNG は可逆なので画質の指定がきかない） */
export const isLossy = (m: Mime) => m !== 'image/png';
/** 透明を保てる形式 */
export const keepsAlpha = (m: Mime) => m !== 'image/jpeg';

/** ファイルの先頭のバイトから形式を判定する（拡張子や MIME が当てにならないとき用） */
export function sniff(b: Uint8Array): string {
  const s = (o: number, n: number) => String.fromCharCode(...b.subarray(o, o + n));
  if (b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return 'image/jpeg';
  if (b[0] === 0x89 && s(1, 3) === 'PNG') return 'image/png';
  if (s(0, 4) === 'RIFF' && s(8, 4) === 'WEBP') return 'image/webp';
  if (s(0, 3) === 'GIF') return 'image/gif';
  if (s(0, 2) === 'BM') return 'image/bmp';
  if (s(4, 4) === 'ftyp') {
    const brand = s(8, 4);
    if (brand === 'avif' || brand === 'avis') return 'image/avif';
    if (/^(heic|heix|hevc|hevx|heim|heis|mif1|msf1)$/.test(brand)) return 'image/heic';
  }
  if ((b[0] === 0x49 && b[1] === 0x49 && b[2] === 0x2a) || (b[0] === 0x4d && b[1] === 0x4d && b[3] === 0x2a)) return 'image/tiff';
  if (s(0, 5) === '<?xml' || s(0, 4) === '<svg') return 'image/svg+xml';
  return '';
}

export function isHeicName(name: string): boolean {
  return /\.(heic|heif)$/i.test(name);
}

/** 書き出す形式を決める。「元の形式のまま」で元が JPEG/PNG/WebP 以外なら、透明の有無で PNG か JPEG */
export function resolveFormat(f: OutFormat, srcMime: string, hasAlpha: boolean, supported: Set<Mime>): Mime {
  if (f !== 'original') {
    const m = MIME[f];
    if (supported.has(m)) return m;
    return hasAlpha ? 'image/png' : 'image/jpeg';
  }
  if (srcMime === 'image/jpeg' || srcMime === 'image/png' || srcMime === 'image/webp') return srcMime;
  if (srcMime === 'image/avif' && supported.has('image/avif')) return 'image/avif';
  return hasAlpha ? 'image/png' : 'image/jpeg';
}

export const SHORT_LABEL: Record<string, string> = {
  'image/jpeg': 'JPEG',
  'image/png': 'PNG',
  'image/webp': 'WebP',
  'image/avif': 'AVIF',
  'image/gif': 'GIF',
  'image/bmp': 'BMP',
  'image/heic': 'HEIC',
  'image/tiff': 'TIFF',
  'image/svg+xml': 'SVG',
};
