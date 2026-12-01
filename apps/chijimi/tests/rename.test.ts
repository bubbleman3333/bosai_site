import { describe, expect, it } from 'vitest';
import { applyRename, baseName, DEFAULT_RENAME, sanitize, uniqueNames, ymd } from '../src/lib/rename.ts';

const date = new Date(2026, 11, 1, 9, 0, 0);
const x = (original: string, index = 0, ext = 'jpg') => ({ original, index, width: 1080, height: 720, ext, date });

describe('ファイル名のルール', () => {
  it('既定は元の名前で、拡張子は保存する形式', () => {
    expect(applyRename(DEFAULT_RENAME, x('IMG_0001.HEIC'))).toBe('IMG_0001.jpg');
    expect(applyRename(DEFAULT_RENAME, x('写真 1.png', 0, 'webp'))).toBe('写真 1.webp');
  });
  it('記号の置き換え', () => {
    const r = { ...DEFAULT_RENAME, template: '{date}_{name}_{w}x{h}_{n}.{fmt}' };
    expect(applyRename(r, x('a.jpg', 2))).toBe('20261201_a_1080x720_3.jpg.jpg');
  });
  it('連番の開始と桁数', () => {
    const r = { ...DEFAULT_RENAME, template: 'item_{n}', start: 0, digits: 3 };
    expect(applyRename(r, x('a.jpg', 0))).toBe('item_000.jpg');
    expect(applyRename(r, x('a.jpg', 12))).toBe('item_012.jpg');
  });
  it('空白を _ に・小文字に', () => {
    const r = { ...DEFAULT_RENAME, spaceToUnderscore: true, lowercase: true };
    expect(applyRename(r, x('My Photo　2026.JPG'))).toBe('my_photo_2026.jpg');
  });
  it('使えない文字は _ に、空なら image', () => {
    expect(applyRename({ ...DEFAULT_RENAME, template: 'a/b:c*?' }, x('z.jpg'))).toBe('a_b_c__.jpg');
    expect(applyRename({ ...DEFAULT_RENAME, template: '   ' }, x('z.jpg'))).toBe('z.jpg');
    expect(sanitize('...')).toBe('image');
  });
  it('拡張子を除いた名前', () => {
    expect(baseName('C:\\photos\\a.b.jpg')).toBe('a.b');
    expect(baseName('.hidden')).toBe('.hidden');
    expect(baseName('noext')).toBe('noext');
  });
  it('日付', () => expect(ymd(date)).toBe('20261201'));
  it('重なった名前には -2, -3（大文字小文字は同じとみなす）', () => {
    expect(uniqueNames(['a.jpg', 'a.jpg', 'A.jpg', 'b.jpg', 'a-2.jpg'])).toEqual(['a.jpg', 'a-2.jpg', 'A-3.jpg', 'b.jpg', 'a-2-2.jpg']);
  });
});
