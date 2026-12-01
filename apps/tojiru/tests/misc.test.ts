import { describe, expect, it } from 'vitest';
import { baseName, formatBytes, safeName, seq, uniqueNames } from '../src/lib/filename.ts';
import { DEFAULT_PREFS, loadPrefs, sanitize } from '../src/lib/settings.ts';
import { jpegOrientation, sniff } from '../src/lib/sniff.ts';
import { crc32, makeZip, readZip } from '../src/lib/zip.ts';

const bytes = (s: string) => new Uint8Array([...s].map((c) => c.charCodeAt(0)));

describe('ファイル名', () => {
  it('baseName・safeName', () => {
    expect(baseName('C:\\docs\\見積書.v2.pdf')).toBe('見積書.v2');
    expect(baseName('.hidden')).toBe('.hidden');
    expect(safeName('a/b:c*?"<>|d')).toBe('a_b_c______d');
    expect(safeName('  ')).toBe('document');
    expect(safeName('あ'.repeat(100)).length).toBe(80);
  });
  it('連番・重複', () => {
    expect(seq(3, 9)).toBe('03');
    expect(seq(3, 120)).toBe('003');
    expect(uniqueNames(['a.pdf', 'A.pdf', 'a.pdf', 'b'])).toEqual(['a.pdf', 'A-2.pdf', 'a-3.pdf', 'b']);
  });
  it('formatBytes（1KB = 1,000 バイト）', () => {
    expect(formatBytes(999)).toBe('999B');
    expect(formatBytes(1500)).toBe('1.5KB');
    expect(formatBytes(250_000)).toBe('250KB');
    expect(formatBytes(1_234_567)).toBe('1.23MB');
    expect(formatBytes(52_000_000)).toBe('52.0MB');
  });
});

describe('種類の判定', () => {
  it('先頭のバイト', () => {
    expect(sniff(bytes('%PDF-1.7\n'))).toBe('pdf');
    expect(sniff(bytes('\n\n  %PDF-1.4'))).toBe('pdf');
    expect(sniff(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('jpeg');
    expect(sniff(bytes('\x89PNG\r\n'))).toBe('png');
    expect(sniff(bytes('RIFF....WEBPVP8 '))).toBe('webp');
    expect(sniff(bytes('hello'))).toBe('unknown');
  });
  it('JPEG の向き', () => {
    // SOI + APP1(Exif, II, IFD0: 1 entry Orientation=6) + SOS
    const tiff = [0x49, 0x49, 0x2a, 0x00, 0x08, 0, 0, 0, 0x01, 0x00, 0x12, 0x01, 0x03, 0x00, 0x01, 0, 0, 0, 0x06, 0x00, 0, 0, 0, 0, 0, 0];
    const app1 = [0x45, 0x78, 0x69, 0x66, 0, 0, ...tiff];
    const b = new Uint8Array([0xff, 0xd8, 0xff, 0xe1, 0, app1.length + 2, ...app1, 0xff, 0xda, 0, 2]);
    expect(jpegOrientation(b)).toBe(6);
    expect(jpegOrientation(new Uint8Array([0xff, 0xd8, 0xff, 0xda, 0, 2]))).toBe(1);
  });
});

describe('ZIP', () => {
  it('CRC32', () => {
    expect(crc32(bytes('123456789')).toString(16)).toBe('cbf43926');
  });
  it('作って読み戻す（UTF-8 の名前）', () => {
    const z = makeZip([
      { name: '第1章.pdf', data: bytes('%PDF-a') },
      { name: 'b.png', data: new Uint8Array([1, 2, 3]) },
    ]);
    const r = readZip(z);
    expect(r.map((f) => f.name)).toEqual(['第1章.pdf', 'b.png']);
    expect([...r[1].data]).toEqual([1, 2, 3]);
    // 終端レコード
    const dv = new DataView(z.buffer);
    expect(dv.getUint32(z.length - 22, true)).toBe(0x06054b50);
    expect(dv.getUint16(z.length - 22 + 10, true)).toBe(2);
  });
});

describe('設定', () => {
  it('壊れた値は既定値に', () => {
    expect(sanitize(null)).toEqual(DEFAULT_PREFS);
    expect(sanitize({ theme: 'pink', thumb: 9999, layout: { perPage: 5, margin: -3 }, numbers: { format: 'x' }, watermark: { color: 'red', text: 3 } })).toMatchObject({
      theme: 'auto',
      thumb: 260,
      layout: { perPage: 1, margin: 0 },
      numbers: { format: 'n' },
      watermark: { color: '#d0312d', text: '社外秘' },
    });
    expect(loadPrefs({ getItem: () => '{bad json' })).toEqual(DEFAULT_PREFS);
    expect(loadPrefs({ getItem: () => JSON.stringify({ theme: 'dark', exportImg: { dpi: 300 } }) })).toMatchObject({ theme: 'dark', exportImg: { dpi: 300, format: 'png' } });
  });
});
