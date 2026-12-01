import { describe, expect, it } from 'vitest';
import { FEATURED, WAIRO } from '../src/data/wairo.ts';
import { CSS_COLORS, JIS_FOREIGN } from '../src/data/named.ts';
import { ALL_NAMED, family, nearestNames, resolveName } from '../src/lib/names.ts';
import { hexToRgb } from '../src/lib/color.ts';

describe('和色データの形式', () => {
  it('100 色以上', () => {
    expect(WAIRO.length).toBeGreaterThanOrEqual(100);
  });
  it('名前・読み（ひらがな）・ローマ字（URL 用）・HEX（#rrggbb 小文字）', () => {
    for (const w of WAIRO) {
      expect(w.name.length, w.slug).toBeGreaterThan(0);
      expect(w.kana, w.name).toMatch(/^[ぁ-ゟ]+$/);
      expect(w.slug, w.name).toMatch(/^[a-z]+$/);
      expect(w.hex, w.name).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
  it('名前とローマ字は重複しない', () => {
    expect(new Set(WAIRO.map((w) => w.name)).size).toBe(WAIRO.length);
    expect(new Set(WAIRO.map((w) => w.slug)).size).toBe(WAIRO.length);
  });
  it('個別ページの色は一覧にあり、説明と使い方がある（薄いページにしない）', () => {
    const slugs = Object.keys(FEATURED);
    expect(slugs.length).toBeGreaterThanOrEqual(20);
    expect(slugs.length).toBeLessThanOrEqual(30);
    for (const s of slugs) {
      expect(WAIRO.find((w) => w.slug === s), s).toBeTruthy();
      expect(FEATURED[s].desc.length, s).toBeGreaterThanOrEqual(60);
      expect(FEATURED[s].use.length, s).toBeGreaterThanOrEqual(25);
    }
  });
  it('注記は一覧にある色だけ', () => {
    expect(WAIRO.filter((w) => w.note).length).toBeGreaterThanOrEqual(8);
  });
});

describe('CSS 色名・JIS 外来語名', () => {
  it('CSS の named colors は 148 色、値は規格どおり（代表値）', () => {
    expect(CSS_COLORS.length).toBe(148);
    expect(new Set(CSS_COLORS.map((c) => c[0])).size).toBe(148);
    const m = Object.fromEntries(CSS_COLORS);
    expect(m.rebeccapurple).toBe('#663399');
    expect(m.cornflowerblue).toBe('#6495ed');
    expect(m.gray).toBe(m.grey);
    for (const [, hex] of CSS_COLORS) expect(hex).toMatch(/^#[0-9a-f]{6}$/);
  });
  it('JIS 外来語名の形式', () => {
    for (const [name, hex] of JIS_FOREIGN) {
      expect(name).toMatch(/^[゠-ヿ]+$/);
      expect(hex).toMatch(/^#[0-9a-f]{6}$/);
    }
  });
  it('色見本の id は重複しない', () => {
    expect(new Set(ALL_NAMED.map((c) => c.id)).size).toBe(ALL_NAMED.length);
  });
});

describe('色名の検索と近い色', () => {
  it('名前・読み・「色」の有無・カタカナで引ける', () => {
    expect(resolveName('山吹色')).toBe('#f8b500');
    expect(resolveName('やまぶき')).toBe('#f8b500');
    expect(resolveName('ヤマブキイロ')).toBe('#f8b500');
    expect(resolveName('Tomato')).toBe('#ff6347');
    expect(resolveName('そんな色')).toBeNull();
  });
  it('同じ色なら距離 0 で先頭に来る', () => {
    const n = nearestNames(hexToRgb('#165e83')!, 3);
    expect(n[0].name).toBe('藍色');
    expect(n[0].d).toBe(0);
    expect(n.length).toBe(3);
  });
  it('色系統の自動分け', () => {
    expect(family('#ffffff')).toBe('neutral');
    expect(family('#2b2b2b')).toBe('neutral');
    expect(family('#e60033')).toBe('red');
    expect(family('#ee7800')).toBe('orange');
    expect(family('#ffd900')).toBe('yellow');
    expect(family('#3eb370')).toBe('green');
    expect(family('#165e83')).toBe('blue');
    expect(family('#884898')).toBe('purple');
    expect(family('#f09199')).toBe('pink');
  });
});
