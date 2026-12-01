import { describe, expect, it } from 'vitest';
import { jpegPdf, mmToPt } from '../src/lib/pdf.ts';
import { DEFAULT_SETTINGS, sanitizeSettings } from '../src/lib/storage.ts';

describe('PDF', () => {
  it('用紙の大きさのページに JPEG をそのまま埋め込み、xref が正しい', () => {
    const jpeg = Uint8Array.from([0xff, 0xd8, 0xff, 0xe0, 1, 2, 3, 0xff, 0xd9]);
    const pdf = jpegPdf(jpeg, 1051, 1500, 89, 127, '証明写真');
    const text = Buffer.from(pdf).toString('latin1');
    expect(text.startsWith('%PDF-1.4')).toBe(true);
    expect(text).toContain(`/MediaBox [0 0 ${mmToPt(89).toFixed(3)} ${mmToPt(127).toFixed(3)}]`);
    expect(mmToPt(127)).toBeCloseTo(360);
    expect(text).toContain('/Width 1051 /Height 1500');
    expect(text).toContain('/Filter /DCTDecode /Length 9');
    const xref = Number(/startxref\n(\d+)/.exec(text)![1]);
    expect(text.slice(xref, xref + 4)).toBe('xref');
    const offs = text.slice(xref).split('\n').slice(3, 9).map((l) => Number(l.slice(0, 10)));
    offs.forEach((o, i) => expect(text.slice(o, o + 7)).toBe(`${i + 1} 0 obj`));
    expect(Buffer.from(pdf).indexOf(Buffer.from(jpeg))).toBeGreaterThan(0);
  });
});

describe('設定の読み込み', () => {
  it('壊れた値は既定値で補い、写真の保存は既定でオフ', () => {
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    expect(DEFAULT_SETTINGS.savePhoto).toBe(false);
    const s = sanitizeSettings({ dpi: 123, paper: '2l', layout: { margin: 99, gap: -1, orientation: 'x' }, extras: [{ spec: 'passport', count: 999 }, 'bad'], bgColor: 'red', savePhoto: 'yes' });
    expect(s.dpi).toBe(300);
    expect(s.paper).toBe('2l');
    expect(s.layout).toEqual({ margin: 20, gap: 0, orientation: 'auto', footer: 0 });
    expect(s.extras).toEqual([{ spec: 'passport', count: 50 }]);
    expect(s.bgColor).toBe('#ffffff');
    expect(s.savePhoto).toBe(false);
  });
});
