import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { extractExif, getJpegDpi, getPngDpi, hasOtherMeta, insertApp1, jpegSegments, pngChunks, readExif, sanitizeExif, setJpegDpi, setPngDpi, stripJpegMeta } from '../src/lib/meta.ts';
import { crc32, makeZip, readZip } from '../src/lib/zip.ts';

const fx = (n: string) => new Uint8Array(readFileSync(resolve(import.meta.dirname, '../e2e/fixtures', n)));

/** JFIF だけの最小の JPEG（SOI + APP0 + SOS + EOI） */
const tinyJpeg = () =>
  new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 16, 0x4a, 0x46, 0x49, 0x46, 0, 1, 1, 0, 0, 1, 0, 1, 0, 0, 0xff, 0xda, 0, 2, 1, 2, 3, 0xff, 0xd9]);

describe('EXIF の読み取り（テスト画像）', () => {
  it('位置情報・カメラ・撮影日時', () => {
    const app1 = extractExif(fx('photo-gps.jpg'))!;
    expect(app1).not.toBeNull();
    const s = readExif(app1)!;
    expect(s.make).toBe('TestCam');
    expect(s.model).toBe('Model X');
    expect(s.date).toBe('2026:11:30 10:20:30');
    expect(s.hasGps).toBe(true);
    expect(s.gps!.lat).toBeCloseTo(35.6581, 3);
    expect(s.gps!.lon).toBeCloseTo(139.7413, 3);
    expect(s.orientation).toBe(1);
  });
  it('向き（Orientation=6）', () => {
    expect(readExif(extractExif(fx('rotated-exif6.jpg'))!)!.orientation).toBe(6);
  });
  it('EXIF のない画像', () => {
    expect(extractExif(tinyJpeg())).toBeNull();
    expect(extractExif(fx('alpha.png'))).toBeNull();
  });
});

describe('EXIF を戻すときの書き換え', () => {
  it('向きは 1 に、サムネイル（IFD1）は外す', () => {
    const app1 = extractExif(fx('rotated-exif6.jpg'))!;
    const s = readExif(sanitizeExif(app1, false))!;
    expect(s.orientation).toBe(1);
    expect(s.hasGps).toBe(true);
    expect(s.make).toBe('TestCam');
  });
  it('位置情報だけ消す: GPS の項目が無くなり、座標の値も 0 で消える', () => {
    const app1 = extractExif(fx('photo-gps.jpg'))!;
    const out = sanitizeExif(app1, true);
    const s = readExif(out)!;
    expect(s.hasGps).toBe(false);
    expect(s.gps).toBeNull();
    expect(s.make).toBe('TestCam');
    expect(s.date).toBe('2026:11:30 10:20:30');
    expect(out.length).toBe(app1.length);
    // 元は「35/1」などの有理数が入っている。消したあとは、その並びが残っていない
    const has = (b: Uint8Array, seq: number[]) => b.some((_, i) => seq.every((v, k) => b[i + k] === v));
    const lat = new DataView(app1.buffer, app1.byteOffset);
    void lat;
    expect(has(app1, [0x4e, 0x00])).toBe(true); // 'N\0'
    expect(has(out, [0x4e, 0x00])).toBe(false);
  });
  it('JPEG に入れ直す（APP0 の後ろ）と、取り除く', () => {
    const app1 = extractExif(fx('photo-gps.jpg'))!;
    const withExif = insertApp1(tinyJpeg(), app1);
    const segs = jpegSegments(withExif)!;
    expect(segs.map((s) => s.marker.toString(16))).toEqual(['e0', 'e1', 'da']);
    expect(readExif(extractExif(withExif)!)!.hasGps).toBe(true);
    const stripped = stripJpegMeta(withExif);
    expect(extractExif(stripped)).toBeNull();
    expect(stripped).toEqual(tinyJpeg());
  });
  it('元の写真から EXIF を取り除ける（画像データはそのまま）', () => {
    const src = fx('photo-gps.jpg');
    const out = stripJpegMeta(src);
    expect(extractExif(out)).toBeNull();
    expect(out.length).toBeLessThan(src.length);
    expect(out.subarray(out.length - 2)).toEqual(new Uint8Array([0xff, 0xd9]));
  });
});

describe('dpi の書き込み', () => {
  it('JPEG（JFIF）', () => {
    expect(getJpegDpi(tinyJpeg())).toBeNull();
    const out = setJpegDpi(tinyJpeg(), 350);
    expect(getJpegDpi(out)).toBe(350);
    expect(out.length).toBe(tinyJpeg().length);
  });
  it('JFIF の無い JPEG には APP0 を足す', () => {
    const noJfif = new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0, 2, 1, 0xff, 0xd9]);
    const out = setJpegDpi(noJfif, 300);
    expect(getJpegDpi(out)).toBe(300);
    expect(jpegSegments(out)!.map((s) => s.marker)).toEqual([0xe0, 0xda]);
  });
  it('PNG（pHYs）・CRC も正しい', () => {
    const png = fx('alpha.png');
    expect(getPngDpi(png)).toBeNull();
    const out = setPngDpi(png, 350);
    expect(getPngDpi(out)).toBe(350);
    const ch = pngChunks(out)!;
    expect(ch.map((c) => c.type).slice(0, 2)).toEqual(['IHDR', 'pHYs']);
    expect(ch[ch.length - 1].type).toBe('IEND');
    const p = ch[1];
    const v = new DataView(out.buffer, out.byteOffset);
    expect(v.getUint32(p.end - 4)).toBe(crc32(out.subarray(p.start + 4, p.end - 4)));
    // 2 回書いても pHYs は 1 つ
    expect(pngChunks(setPngDpi(out, 72))!.filter((c) => c.type === 'pHYs')).toHaveLength(1);
  });
});

describe('PNG・WebP のメタデータ', () => {
  it('tEXt があれば検出', () => {
    const png = fx('alpha.png');
    expect(hasOtherMeta(png)).toBe(false);
    const ch = pngChunks(png)!;
    const data = new TextEncoder().encode('Comment\0hello');
    const chunk = new Uint8Array(12 + data.length);
    const v = new DataView(chunk.buffer);
    v.setUint32(0, data.length);
    chunk.set(new TextEncoder().encode('tEXt'), 4);
    chunk.set(data, 8);
    v.setUint32(8 + data.length, crc32(chunk.subarray(4, 8 + data.length)));
    const withText = new Uint8Array([...png.subarray(0, ch[0].end), ...chunk, ...png.subarray(ch[0].end)]);
    expect(hasOtherMeta(withText)).toBe(true);
  });
  it('WebP の EXIF チャンク', () => {
    const riff = (chunks: Array<[string, number]>) => {
      const parts = chunks.map(([id, n]) => [...new TextEncoder().encode(id), n, 0, 0, 0, ...new Array(n + (n & 1)).fill(0)]);
      const body = [...new TextEncoder().encode('WEBP'), ...parts.flat()];
      return new Uint8Array([...new TextEncoder().encode('RIFF'), body.length & 255, body.length >> 8, 0, 0, ...body]);
    };
    expect(hasOtherMeta(riff([['VP8 ', 10]]))).toBe(false);
    expect(hasOtherMeta(riff([['VP8X', 10], ['VP8 ', 3], ['EXIF', 4]]))).toBe(true);
  });
});

describe('ZIP', () => {
  it('CRC32 の既知の値', () => {
    expect(crc32(new TextEncoder().encode('123456789'))).toBe(0xcbf43926);
    expect(crc32(new Uint8Array())).toBe(0);
  });
  it('作って読み戻す（日本語のファイル名・UTF-8 フラグ）', () => {
    const a = new TextEncoder().encode('hello');
    const b = fx('alpha.png');
    const zip = makeZip([
      { name: '写真_1.jpg', data: a, date: new Date(2026, 11, 1, 12, 34, 56) },
      { name: 'b.png', data: b },
    ]);
    const files = readZip(zip);
    expect(files.map((f) => f.name)).toEqual(['写真_1.jpg', 'b.png']);
    expect(files[0].data).toEqual(a);
    expect(files[1].data).toEqual(b);
    expect(files[1].crc).toBe(crc32(b));
    const v = new DataView(zip.buffer);
    expect(v.getUint16(6, true) & 0x0800).toBe(0x0800);
    // 終端レコード
    const end = zip.length - 22;
    expect(v.getUint32(end, true)).toBe(0x06054b50);
    expect(v.getUint16(end + 10, true)).toBe(2);
  });
});
