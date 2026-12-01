import { describe, expect, it } from 'vitest';
import { resolveFormat, sniff } from '../src/lib/format.ts';
import { CROP_RATIOS, findPreset, presetPixels, PRESETS } from '../src/lib/presets.ts';
import { applyPreset, cropRatioOf, DEFAULT_SETTINGS, normalizeSettings } from '../src/lib/settings.ts';
import { makePlan, NO_ORIENT, parseRatio } from '../src/lib/size.ts';

describe('プリセット', () => {
  it('ID は重複しない・すべてのグループに 3 つ以上', () => {
    expect(new Set(PRESETS.map((p) => p.id)).size).toBe(PRESETS.length);
    for (const g of ['sns', 'ec', 'blog', 'print', 'web']) expect(PRESETS.filter((p) => p.group === g).length).toBeGreaterThanOrEqual(3);
  });

  it('当てると設定がまとめて変わる（メルカリ）', () => {
    const s = applyPreset({ ...DEFAULT_SETTINGS, crop: '16:9', targetOn: true }, findPreset('mercari')!);
    expect(s.presetId).toBe('mercari');
    expect(s.resize).toMatchObject({ mode: 'box', width: 1080, height: 1080, fit: 'cover' });
    expect(s.crop).toBe('none');
    expect(s.format).toBe('jpeg');
    expect(s.targetOn).toBe(false);
  });

  it('メルカリ: 縦長の写真も 1080×1080 になる', () => {
    const s = applyPreset(DEFAULT_SETTINGS, findPreset('mercari')!);
    const p = makePlan(3024, 4032, NO_ORIENT, { ratio: cropRatioOf(s), cx: 0.5, cy: 0.5, zoom: 1 }, s.resize);
    expect(p.out).toEqual({ w: 1080, h: 1080 });
  });

  it('証明写真 縦 4×横 3cm（350dpi）は 413×551px', () => {
    const s = applyPreset(DEFAULT_SETTINGS, findPreset('id-3x4')!);
    expect(s.resize).toMatchObject({ mode: 'print', printW: 3, printH: 4, dpi: 350 });
    const p = makePlan(3000, 4000, NO_ORIENT, { ratio: null, cx: 0.5, cy: 0.5, zoom: 1 }, s.resize);
    expect(p.out).toEqual({ w: 413, h: 551 });
    expect(presetPixels(findPreset('id-3x4')!)).toBe('413×551px');
    expect(presetPixels(findPreset('id-35x45')!)).toBe('482×620px');
    expect(presetPixels(findPreset('a4')!)).toBe('2480×3508px');
  });

  it('容量のプリセットは目標サイズをオンにする', () => {
    const s = applyPreset(DEFAULT_SETTINGS, findPreset('kb-200')!);
    expect(s.targetOn).toBe(true);
    expect(s.targetKB).toBe(200);
    expect(s.resize.mode).toBe('none');
  });

  it('長辺のプリセットは「元より大きくしない」', () => {
    const s = applyPreset(DEFAULT_SETTINGS, findPreset('line')!);
    expect(s.resize).toMatchObject({ mode: 'long', long: 1920, noEnlarge: true });
    const s2 = applyPreset(DEFAULT_SETTINGS, findPreset('insta-square')!);
    expect(s2.resize.noEnlarge).toBe(false);
  });

  it('すべてのプリセットが正しい出力サイズを作れる', () => {
    for (const pr of PRESETS) {
      const s = applyPreset(DEFAULT_SETTINGS, pr);
      const p = makePlan(4032, 3024, NO_ORIENT, { ratio: cropRatioOf(s), cx: 0.5, cy: 0.5, zoom: 1 }, s.resize);
      expect(p.out.w, pr.id).toBeGreaterThan(0);
      expect(p.out.h, pr.id).toBeGreaterThan(0);
      if (pr.resize?.mode === 'box') expect(p.out, pr.id).toEqual({ w: pr.resize.width, h: pr.resize.height });
    }
  });

  it('切り抜きの比率の選択肢はすべて解釈できる', () => {
    for (const c of CROP_RATIOS) {
      if (c.id === 'none' || c.id === 'custom') continue;
      expect(parseRatio(c.id), c.id).not.toBeNull();
      expect(cropRatioOf({ ...DEFAULT_SETTINGS, crop: c.id })).toBeCloseTo(parseRatio(c.id)!);
    }
    expect(cropRatioOf({ ...DEFAULT_SETTINGS, crop: 'custom', cropW: 5, cropH: 2 })).toBe(2.5);
    expect(cropRatioOf({ ...DEFAULT_SETTINGS, crop: 'none' })).toBeNull();
  });
});

describe('設定の保存データ', () => {
  it('壊れたデータは既定値で埋める', () => {
    expect(normalizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    const s = normalizeSettings({ quality: 500, format: 'gif', resize: { mode: 'long', long: -5 }, bg: 'red', meta: 'gps', rename: { template: 'x_{n}', digits: 99 } });
    expect(s.quality).toBe(100);
    expect(s.format).toBe('original');
    expect(s.resize.mode).toBe('long');
    expect(s.resize.long).toBe(1);
    expect(s.bg).toBe('#ffffff');
    expect(s.meta).toBe('gps');
    expect(s.rename.template).toBe('x_{n}');
    expect(s.rename.digits).toBe(8);
  });
  it('EXIF は既定で「すべて消す」', () => expect(DEFAULT_SETTINGS.meta).toBe('all'));
});

describe('形式', () => {
  const all = new Set(['image/jpeg', 'image/png', 'image/webp'] as const);
  it('先頭のバイトで判定', () => {
    expect(sniff(new Uint8Array([0xff, 0xd8, 0xff, 0xe0]))).toBe('image/jpeg');
    expect(sniff(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a]))).toBe('image/png');
    const heic = new TextEncoder().encode('\0\0\0\x18ftypheic\0\0\0\0');
    expect(sniff(heic)).toBe('image/heic');
    const avif = new TextEncoder().encode('\0\0\0\x18ftypavif\0\0\0\0');
    expect(sniff(avif)).toBe('image/avif');
    expect(sniff(new TextEncoder().encode('RIFF\0\0\0\0WEBPVP8 '))).toBe('image/webp');
    expect(sniff(new TextEncoder().encode('hello'))).toBe('');
  });
  it('書き出す形式の決定', () => {
    expect(resolveFormat('original', 'image/png', true, all)).toBe('image/png');
    expect(resolveFormat('original', 'image/heic', false, all)).toBe('image/jpeg');
    expect(resolveFormat('original', 'image/gif', true, all)).toBe('image/png');
    expect(resolveFormat('webp', 'image/jpeg', false, all)).toBe('image/webp');
    // AVIF に非対応のブラウザでは、透明の有無で PNG か JPEG
    expect(resolveFormat('avif', 'image/jpeg', false, all)).toBe('image/jpeg');
    expect(resolveFormat('avif', 'image/png', true, all)).toBe('image/png');
  });
});
