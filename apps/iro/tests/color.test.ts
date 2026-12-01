import { describe, expect, it } from 'vitest';
import {
  cmykToRgb,
  formatColor,
  hexToRgb,
  hslToRgb,
  hsvToRgb,
  normHex,
  oklchInGamut,
  oklchToRgb,
  parseColor,
  rgbToCmyk,
  rgbToHex,
  rgbToHsl,
  rgbToHsv,
  rgbToOklab,
  rgbToOklch,
  type Rgb,
} from '../src/lib/color.ts';
import { resolveName } from '../src/lib/names.ts';

/** 0〜255 の全体から決まった間隔で拾った色（端の値も含む） */
function* grid(step = 17): Generator<Rgb> {
  for (let r = 0; r <= 255; r += step) for (let g = 0; g <= 255; g += step) for (let b = 0; b <= 255; b += step) yield { r, g, b };
}
const maxDiff = (a: Rgb, b: Rgb) => Math.max(Math.abs(a.r - b.r), Math.abs(a.g - b.g), Math.abs(a.b - b.b));

describe('HEX', () => {
  it('3 桁・6 桁・8 桁、# なし、大文字を読める', () => {
    expect(hexToRgb('#f00')).toEqual({ r: 255, g: 0, b: 0 });
    expect(hexToRgb('165E83')).toEqual({ r: 22, g: 94, b: 131 });
    expect(hexToRgb('#165e83cc')).toEqual({ r: 22, g: 94, b: 131 });
    expect(hexToRgb('#12')).toBeNull();
    expect(hexToRgb('#ggg')).toBeNull();
    expect(normHex('#ABC')).toBe('#aabbcc');
  });
  it('全色の往復（HEX → RGB → HEX）が一致する', () => {
    for (const c of grid(15)) expect(hexToRgb(rgbToHex(c))).toEqual(c);
  });
});

describe('色空間の往復変換（誤差 0.5 未満＝丸めると元の値）', () => {
  const cases: [string, (c: Rgb) => Rgb][] = [
    ['HSL', (c) => hslToRgb(rgbToHsl(c))],
    ['HSV', (c) => hsvToRgb(rgbToHsv(c))],
    ['CMYK', (c) => cmykToRgb(rgbToCmyk(c))],
    ['OKLCH', (c) => oklchToRgb(rgbToOklch(c))],
  ];
  for (const [name, f] of cases) {
    it(name, () => {
      let worst = 0;
      for (const c of grid()) worst = Math.max(worst, maxDiff(c, f(c)));
      expect(worst).toBeLessThan(0.5);
    });
  }
  it('書き出した文字列を読み直しても同じ色（丸めた表記でも HEX で ±1 以内）', () => {
    for (const c of grid(51)) {
      for (const f of ['hex', 'rgb', 'hsl', 'hsv', 'cmyk', 'oklch'] as const) {
        const back = parseColor(formatColor(c, f))!;
        // HSL・HSV・CMYK は整数の % に丸めるので最大 ±2〜3 程度ずれる
        expect(maxDiff(c, back), `${f} ${formatColor(c, f)}`).toBeLessThanOrEqual(f === 'hex' || f === 'rgb' ? 0 : 3.2);
      }
    }
  });
});

describe('既知の値', () => {
  it('HSL・HSV・CMYK', () => {
    expect(rgbToHsl({ r: 255, g: 0, b: 0 })).toEqual({ h: 0, s: 100, l: 50 });
    expect(formatColor({ r: 22, g: 94, b: 131 }, 'hsl')).toBe('hsl(200, 71%, 30%)');
    expect(formatColor({ r: 22, g: 94, b: 131 }, 'hsv')).toBe('hsv(200, 83%, 51%)');
    expect(formatColor({ r: 255, g: 0, b: 0 }, 'cmyk')).toBe('cmyk(0%, 100%, 100%, 0%)');
    expect(formatColor({ r: 0, g: 0, b: 0 }, 'cmyk')).toBe('cmyk(0%, 0%, 0%, 100%)');
    expect(formatColor({ r: 128, g: 128, b: 128 }, 'hsl')).toBe('hsl(0, 0%, 50%)');
  });
  it('OKLab（Ottosson の参照値: 白は L=1・a=b=0、sRGB の赤）', () => {
    const w = rgbToOklab({ r: 255, g: 255, b: 255 });
    expect(w.L).toBeCloseTo(1, 4);
    expect(Math.abs(w.a)).toBeLessThan(1e-4);
    expect(Math.abs(w.b)).toBeLessThan(1e-4);
    const red = rgbToOklch({ r: 255, g: 0, b: 0 });
    expect(red.L).toBeCloseTo(0.628, 3);
    expect(red.C).toBeCloseTo(0.2577, 3);
    expect(red.h).toBeCloseTo(29.23, 1);
    expect(formatColor({ r: 255, g: 0, b: 0 }, 'oklch')).toBe('oklch(62.8% 0.2577 29.23)');
  });
  it('sRGB の外の OKLCH は彩度を下げて収める（明度と色相はほぼ保つ）', () => {
    const c = { L: 0.7, C: 0.4, h: 150 };
    expect(oklchInGamut(c)).toBe(false);
    const rgb = oklchToRgb(c);
    const back = rgbToOklch(rgb);
    expect(Math.abs(back.L - 0.7)).toBeLessThan(0.02);
    expect(Math.abs(back.h - 150)).toBeLessThan(5);
    expect(back.C).toBeLessThan(0.4);
  });
});

describe('parseColor', () => {
  const t = (s: string) => {
    const c = parseColor(s, resolveName);
    return c ? rgbToHex(c) : null;
  };
  it('いろいろな書き方', () => {
    expect(t('#165e83')).toBe('#165e83');
    expect(t('165e83')).toBe('#165e83');
    expect(t('＃１６５Ｅ８３')).toBe('#165e83');
    expect(t('rgb(22, 94, 131)')).toBe('#165e83');
    expect(t('rgb(22 94 131 / 50%)')).toBe('#165e83');
    expect(t('rgba(255,0,0,0.5)')).toBe('#ff0000');
    expect(t('rgb(100%, 0%, 0%)')).toBe('#ff0000');
    expect(t('22, 94, 131')).toBe('#165e83');
    expect(t('22 94 131')).toBe('#165e83');
    expect(t('hsl(0, 100%, 50%)')).toBe('#ff0000');
    expect(t('hsl(120deg 100% 25%)')).toBe('#008000');
    expect(t('hsb(0, 100%, 100%)')).toBe('#ff0000');
    expect(t('cmyk(0%, 100%, 100%, 0%)')).toBe('#ff0000');
    expect(t('cmyk(0, 1, 1, 0)')).toBe('#ff0000');
    expect(t('oklch(62.8% 0.2577 29.23)')).toBe('#ff0000');
    expect(t('oklch(0.628 0.2577 29.23)')).toBe('#ff0000');
    expect(t('rebeccapurple')).toBe('#663399');
    expect(t('藍色')).toBe('#165e83');
    expect(t('あいいろ')).toBe('#165e83');
    expect(t('藍')).toBe('#165e83');
    expect(t('コバルトブルー')).toBe('#0068b7');
  });
  it('読めないもの', () => {
    for (const s of ['', 'abc def', 'rgb(300, 0, 0)', 'hsl(1,2)', '#12345', 'notacolor', '1000 0 0']) expect(t(s), s).toBeNull();
  });
});
