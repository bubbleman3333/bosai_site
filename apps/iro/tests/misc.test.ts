import { describe, expect, it } from 'vitest';
import { hexToRgb, rgbToOklch } from '../src/lib/color.ts';
import { gradientSteps, scheme, SCHEMES, tailwindScale, tintsShades } from '../src/lib/harmony.ts';
import { extractPalette } from '../src/lib/extract.ts';
import { entries, exportCode, slug } from '../src/lib/exporters.ts';
import { decodeShare, DEFAULT_STATE, encodeShare, pushHistory, sanitize } from '../src/lib/state.ts';

const h = (x: string) => hexToRgb(x)!;

describe('配色', () => {
  it('補色は色相が 180° 反対、トライアドは 120° ずつ', () => {
    expect(scheme(h('#ff0000'), 'complement')).toEqual(['#ff0000', '#00ffff']);
    expect(scheme(h('#ff0000'), 'triad')).toEqual(['#ff0000', '#00ff00', '#0000ff']);
    expect(scheme(h('#ff0000'), 'square')).toEqual(['#ff0000', '#80ff00', '#00ffff', '#8000ff']);
  });
  it('どの配色も先頭は基準色', () => {
    for (const s of SCHEMES) expect(scheme(h('#165e83'), s)[0]).toBe('#165e83');
  });
});

describe('グラデーション（50〜950）', () => {
  it('11 段階、明るい順、基準色がそのまま 1 つ入る', () => {
    const sc = tailwindScale(h('#165e83'));
    expect(sc.map((s) => s.step)).toEqual([50, 100, 200, 300, 400, 500, 600, 700, 800, 900, 950]);
    expect(sc.filter((s) => s.base).map((s) => s.hex)).toEqual(['#165e83']);
    const L = sc.map((s) => rgbToOklch(h(s.hex)).L);
    for (let i = 1; i < L.length; i++) expect(L[i]).toBeLessThan(L[i - 1]);
  });
  it('2 色の補間: 端は元の色、段数どおり', () => {
    const g = gradientSteps(h('#165e83'), h('#f8b500'), 5);
    expect(g.length).toBe(5);
    expect(g[0]).toBe('#165e83');
    expect(g[4]).toBe('#f8b500');
    expect(gradientSteps(h('#000000'), h('#ffffff'), 3, 'srgb')).toEqual(['#000000', '#808080', '#ffffff']);
  });
  it('明るく・暗く', () => {
    const t = tintsShades(h('#808080'), 3);
    expect(t.tints.length).toBe(3);
    expect(t.shades[2] < '#808080').toBe(true);
  });
});

describe('画像からの色の抽出', () => {
  /** 指定した色を割合どおりに並べた画像 */
  function img(parts: [string, number][], alphaPart = 0): Uint8ClampedArray {
    const out: number[] = [];
    for (const [hex, n] of parts) {
      const c = h(hex);
      for (let i = 0; i < n; i++) out.push(c.r, c.g, c.b, 255);
    }
    for (let i = 0; i < alphaPart; i++) out.push(255, 0, 0, 0);
    return new Uint8ClampedArray(out);
  }
  it('主要色を割合の大きい順に、ほぼ元の色で取り出す', () => {
    const p = extractPalette(img([['#165e83', 6000], ['#f8b500', 3000], ['#fbfaf5', 1000]]), 5);
    expect(p.map((x) => x.hex)).toEqual(['#165e83', '#f8b500', '#fbfaf5']);
    expect(p[0].share).toBeCloseTo(0.6, 2);
    expect(p[1].share).toBeCloseTo(0.3, 2);
  });
  it('透明な画素は数えない・空なら空', () => {
    const p = extractPalette(img([['#000000', 500]], 5000), 3);
    expect(p.map((x) => x.hex)).toEqual(['#000000']);
    expect(p[0].share).toBe(1);
    expect(extractPalette(new Uint8ClampedArray(0), 4)).toEqual([]);
  });
  it('ノイズのある色でも近い色にまとまる', () => {
    const out: number[] = [];
    let seed = 1;
    const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647 - 0.5) * 16;
    for (let i = 0; i < 4000; i++) out.push(200 + rnd(), 30 + rnd(), 40 + rnd(), 255);
    for (let i = 0; i < 4000; i++) out.push(30 + rnd(), 60 + rnd(), 200 + rnd(), 255);
    const p = extractPalette(new Uint8ClampedArray(out), 4);
    expect(p.length).toBeLessThanOrEqual(4);
    const top2 = p.slice(0, 2).map((x) => x.rgb);
    expect(top2.some((c) => c.r > 180 && c.b < 60)).toBe(true);
    expect(top2.some((c) => c.b > 180 && c.r < 60)).toBe(true);
  });
});

describe('書き出し', () => {
  it('変数名を安全な形に', () => {
    expect(slug('Brand Color!')).toBe('brand-color');
    expect(slug('ブランド')).toBe('color');
    expect(slug('1st')).toBe('color-1st');
  });
  it('CSS 変数・SCSS・Tailwind・JSON', () => {
    const list = entries('palette', ['#165e83', '#f8b500'], '#165e83');
    expect(exportCode('css', 'brand', list)).toBe(':root {\n  --brand-1: #165e83;\n  --brand-2: #f8b500;\n}\n');
    expect(exportCode('scss', 'brand', list)).toContain('$brand-2: #f8b500;');
    expect(exportCode('tailwind', 'brand', list)).toContain("1: '#165e83',");
    expect(exportCode('tailwind4', 'brand', list)).toContain('--color-brand-1: #165e83;');
    expect(JSON.parse(exportCode('json', 'brand', list))).toEqual({ brand: { 1: '#165e83', 2: '#f8b500' } });
    const sc = entries('scale', [], '#165e83');
    expect(sc.map((x) => x[0])).toEqual(['50', '100', '200', '300', '400', '500', '600', '700', '800', '900', '950']);
  });
});

describe('共有 URL・保存データ', () => {
  it('往復で同じ状態とツール', () => {
    const st = { ...DEFAULT_STATE, hex: '#123456', palette: ['#111111', '#abcdef'], fg: '#000000', bg: '#ffffff' };
    const code = encodeShare(st, 'contrast');
    expect(code).toContain('c=123456');
    const d = decodeShare('#' + code, DEFAULT_STATE)!;
    expect(d.tool).toBe('contrast');
    expect(d.state.hex).toBe('#123456');
    expect(d.state.palette).toEqual(['#111111', '#abcdef']);
    expect(d.state.fg).toBe('#000000');
    const g = decodeShare('#' + encodeShare({ ...st, gradTo: '#ff0000', gradSteps: 9 }, 'gradation'), DEFAULT_STATE)!;
    expect(g.state.gradTo).toBe('#ff0000');
    expect(g.state.gradSteps).toBe(9);
  });
  it('壊れた共有 URL は無視・壊れた保存データは既定に', () => {
    expect(decodeShare('#c=zzz', DEFAULT_STATE)).toBeNull();
    expect(decodeShare('', DEFAULT_STATE)).toBeNull();
    expect(decodeShare('#c=fff&t=nope&p=xyz-000', DEFAULT_STATE)).toEqual({ state: { ...DEFAULT_STATE, hex: '#ffffff', palette: ['#000000'] }, tool: null });
    expect(sanitize({ hex: 'x', palette: 'no', gradSteps: 99, scheme: 'zzz' })).toEqual({ ...DEFAULT_STATE, palette: DEFAULT_STATE.palette });
    expect(sanitize(null)).toEqual(DEFAULT_STATE);
  });
  it('履歴: 新しい色を先頭に、重複は前に出す', () => {
    expect(pushHistory(['#111111', '#222222'], '#222222')).toEqual(['#222222', '#111111']);
  });
});
