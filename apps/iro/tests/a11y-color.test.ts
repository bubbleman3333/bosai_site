import { describe, expect, it } from 'vitest';
import { hexToRgb, rgbToOklch, type Rgb } from '../src/lib/color.ts';
import { adjustForContrast, bestBlackOrWhite, contrastRatio, judge, level, ratioText } from '../src/lib/contrast.ts';
import { MACHADO, simulate, simulatePixels } from '../src/lib/cvd.ts';

const h = (x: string) => hexToRgb(x)!;

describe('WCAG コントラスト比（既知の値）', () => {
  it('白と黒は 21:1、同じ色は 1:1', () => {
    expect(contrastRatio(h('#ffffff'), h('#000000'))).toBeCloseTo(21, 6);
    expect(contrastRatio(h('#777777'), h('#777777'))).toBe(1);
  });
  it('順番を入れ替えても同じ', () => {
    expect(contrastRatio(h('#165e83'), h('#ffffff'))).toBe(contrastRatio(h('#ffffff'), h('#165e83')));
  });
  it('よく知られた値', () => {
    // #767676 は白背景で 4.5:1 を満たす最も明るい灰色として知られる
    expect(contrastRatio(h('#767676'), h('#ffffff'))).toBeCloseTo(4.54, 2);
    expect(contrastRatio(h('#777777'), h('#ffffff'))).toBeLessThan(4.5);
    expect(contrastRatio(h('#ff0000'), h('#ffffff'))).toBeCloseTo(4.0, 2);
    expect(contrastRatio(h('#0000ff'), h('#ffffff'))).toBeCloseTo(8.59, 2);
    expect(contrastRatio(h('#008000'), h('#ffffff'))).toBeCloseTo(5.14, 2);
  });
  it('判定: 文字の大きさ別', () => {
    const j = (r: number) => Object.fromEntries(judge(r).map((x) => [x.id, x.pass]));
    expect(j(4.54)).toEqual({ 'aa-normal': true, 'aa-large': true, 'aaa-normal': false, 'aaa-large': true, ui: true });
    expect(j(3.2)).toEqual({ 'aa-normal': false, 'aa-large': true, 'aaa-normal': false, 'aaa-large': false, ui: true });
    expect(j(7)).toEqual({ 'aa-normal': true, 'aa-large': true, 'aaa-normal': true, 'aaa-large': true, ui: true });
    expect(level(2.9)).toBe('Fail');
    expect(level(3)).toBe('AA Large');
    expect(level(4.5)).toBe('AA');
    expect(level(7.1)).toBe('AAA');
  });
  it('表示は切り捨て（4.499 を 4.50 と見せない）', () => {
    expect(ratioText(4.4999)).toBe('4.49:1');
    expect(ratioText(21)).toBe('21.00:1');
  });
});

describe('読みやすい文字色の提案', () => {
  it('白と黒のどちらか', () => {
    expect(bestBlackOrWhite(h('#165e83')).hex).toBe('#ffffff');
    expect(bestBlackOrWhite(h('#f8b500')).hex).toBe('#000000');
  });
  it('色相を保って明度だけ変え、目標の比を満たす（HEX に丸めたあとでも）', () => {
    const bg = h('#ffffff');
    for (const fg of ['#ff0000', '#f8b500', '#7ebea5', '#a0d8ef', '#bbbcde']) {
      for (const target of [4.5, 7]) {
        const r = adjustForContrast(h(fg), bg, target)!;
        expect(r, `${fg} ${target}`).not.toBeNull();
        expect(contrastRatio(r.color, bg)).toBeGreaterThanOrEqual(target);
        const a = rgbToOklch(h(fg)), b = rgbToOklch(r.color);
        if (a.C > 0.05) expect(Math.abs(((b.h - a.h + 540) % 360) - 180), fg).toBeLessThan(12);
      }
    }
  });
  it('すでに満たしていればそのまま', () => {
    expect(adjustForContrast(h('#000000'), h('#ffffff'), 4.5)!.hex).toBe('#000000');
  });
  it('中間の灰色の背景で 7:1 は白黒どちらでも届かないことがある → null', () => {
    expect(adjustForContrast(h('#777777'), h('#777777'), 7)).toBeNull();
  });
});

describe('色覚シミュレーション（Machado 2009, 重さ 1.0）', () => {
  it('行列の各行の和は 1（白・灰色はそのまま）', () => {
    for (const m of Object.values(MACHADO)) for (const row of m) expect(row[0] + row[1] + row[2]).toBeCloseTo(1, 4);
    for (const t of ['protan', 'deutan', 'tritan', 'achroma'] as const) {
      for (const g of [0, 64, 128, 255]) {
        const s = simulate({ r: g, g, b: g }, t);
        expect(Math.round(s.r)).toBe(g);
        expect(Math.round(s.g)).toBe(g);
        expect(Math.round(s.b)).toBe(g);
      }
    }
  });
  it('論文の行列の値（P 型・D 型・T 型の 1 行目）', () => {
    expect(MACHADO.protan[0]).toEqual([0.152286, 1.052583, -0.204868]);
    expect(MACHADO.deutan[0]).toEqual([0.367322, 0.860646, -0.227968]);
    expect(MACHADO.tritan[0]).toEqual([1.255528, -0.076749, -0.178779]);
  });
  it('P 型・D 型では赤と緑が近づく（ΔE が小さくなる）', () => {
    const red: Rgb = { r: 220, g: 50, b: 47 }, green: Rgb = { r: 60, g: 160, b: 60 };
    const d = (a: Rgb, b: Rgb) => Math.hypot(a.r - b.r, a.g - b.g, a.b - b.b);
    for (const t of ['protan', 'deutan'] as const) expect(d(simulate(red, t), simulate(green, t))).toBeLessThan(d(red, green) * 0.6);
  });
  it('画素の一括変換は 1 色ずつの変換と同じ（透明度は保つ）', () => {
    const px = new Uint8ClampedArray([255, 0, 0, 255, 0, 128, 255, 40, 12, 200, 99, 0]);
    for (const t of ['protan', 'deutan', 'tritan', 'achroma'] as const) {
      const out = simulatePixels(px, t);
      for (let i = 0; i < px.length; i += 4) {
        const s = simulate({ r: px[i], g: px[i + 1], b: px[i + 2] }, t);
        expect(Math.abs(out[i] - s.r)).toBeLessThanOrEqual(1);
        expect(Math.abs(out[i + 1] - s.g)).toBeLessThanOrEqual(1);
        expect(Math.abs(out[i + 2] - s.b)).toBeLessThanOrEqual(1);
        expect(out[i + 3]).toBe(px[i + 3]);
      }
    }
  });
});
