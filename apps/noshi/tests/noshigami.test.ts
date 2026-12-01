import { describe, expect, it } from 'vitest';
import { PAPERS, TANZAKU, fitSize, layout, nameColumns, nameList, pageCss, paperById, units } from '../src/lib/noshigami.ts';

describe('のし紙の寸法', () => {
  it('紙の大きさ（mm）', () => {
    expect([PAPERS.A4.w, PAPERS.A4.h]).toEqual([210, 297]);
    expect([PAPERS.B5.w, PAPERS.B5.h]).toEqual([182, 257]);
    expect([PAPERS.A3.w, PAPERS.A3.h]).toEqual([297, 420]);
    expect([PAPERS.tanzaku.w, PAPERS.tanzaku.h]).toEqual([210, 297]);
    expect(pageCss(PAPERS.A4)).toBe('@page{size:210mm 297mm;margin:0}');
    expect(pageCss(PAPERS.B5)).toBe('@page{size:182mm 257mm;margin:0}');
    expect(paperById('nai').id).toBe('A4');
  });
  it('A4・B5・A3 は 1 枚、短冊は A4 に 60×200mm を 3 枚（はみ出さず、余白 5mm 以上）', () => {
    for (const id of ['A4', 'B5', 'A3'] as const) expect(units(PAPERS[id])).toEqual([{ x: 0, y: 0, w: PAPERS[id].w, h: PAPERS[id].h }]);
    const u = units(PAPERS.tanzaku);
    expect(u).toHaveLength(3);
    for (const b of u) {
      expect([b.w, b.h]).toEqual([TANZAKU.w, TANZAKU.h]);
      expect(b.x).toBeGreaterThanOrEqual(5);
      expect(b.y).toBeGreaterThanOrEqual(5);
      expect(b.x + b.w).toBeLessThanOrEqual(210 - 5);
      expect(b.y + b.h).toBeLessThanOrEqual(297 - 5);
    }
    expect(u[1].x - (u[0].x + u[0].w)).toBe(TANZAKU.gap);
    // 中央そろえ
    expect(u[0].x).toBeCloseTo(210 - (u[2].x + u[2].w), 6);
  });
  it('配置: 表書き → 水引の帯 → 名前 の順に重ならず、のしは右上で紙の内側', () => {
    for (const p of Object.values(PAPERS)) {
      const b = units(p)[0];
      const L = layout(b.w, b.h);
      expect(L.omote.top).toBeGreaterThan(0);
      expect(L.omote.top).toBeLessThan(L.omote.bottom);
      expect(L.omote.bottom).toBeLessThan(L.name.top);
      expect(L.name.bottom).toBeLessThan(b.h);
      if (L.band !== null) {
        expect(L.omote.bottom).toBeLessThan(L.band);
        expect(L.band).toBeLessThan(L.name.top);
        expect(L.noshi.x).toBeGreaterThan(b.w / 2);
      }
      expect(L.noshi.x + L.noshi.w).toBeLessThanOrEqual(b.w);
      expect(L.noshi.y + L.noshi.h).toBeLessThanOrEqual(L.omote.bottom + (L.band === null ? 0 : b.h));
    }
    expect(layout(210, 297).band).toBeCloseTo(118.8, 1);
    expect(layout(60, 200).band).toBeNull();
  });
  it('文字の大きさは範囲に収まる', () => {
    expect(fitSize('寿', 0, 100, 30)).toBe(30);
    expect(fitSize('御出産御祝', 0, 100, 30)).toBeCloseTo(19.2, 5);
    expect(fitSize('', 0, 100, 30)).toBe(30);
  });
});

describe('名前の列', () => {
  const L = layout(210, 297);
  it('1 人は紙の中央', () => {
    const c = nameColumns(L, ['山田太郎']);
    expect(c).toHaveLength(1);
    expect(c[0].x).toBeCloseTo(105, 6);
    expect(c[0].size).toBeCloseTo(L.name.max, 6);
  });
  it('連名は右から順に（右が目上）、全体が中央・紙の内側', () => {
    const c = nameColumns(L, ['山田太郎', '佐藤花子', '鈴木一郎']);
    expect(c.map((x) => x.text)).toEqual(['山田太郎', '佐藤花子', '鈴木一郎']);
    expect(c[0].x).toBeGreaterThan(c[1].x);
    expect(c[1].x).toBeCloseTo(105, 6);
    for (const x of c) expect(x.x).toBeGreaterThan(0);
  });
  it('4 人以上は代表者と「外一同」', () => {
    expect(nameList(['a', 'b', 'c', 'd'])).toEqual({ cols: ['a'], extra: true });
    expect(nameList([' a ', '', 'b'])).toEqual({ cols: ['a', 'b'], extra: false });
    const c = nameColumns(L, ['山田', '佐藤', '鈴木', '田中']);
    expect(c.map((x) => x.text)).toEqual(['山田', '外一同']);
    expect(c[1].x).toBeLessThan(c[0].x);
  });
  it('会社名は名前の右に小さく', () => {
    const c = nameColumns(L, ['山田太郎'], '株式会社サンプル');
    expect(c[0].kind).toBe('company');
    expect(c[0].x).toBeGreaterThan(c[1].x);
    expect(c[0].size).toBeLessThan(c[1].size);
    expect(c[1].x).toBeCloseTo(105, 6);
  });
  it('長い名前は小さくして範囲に収める', () => {
    const c = nameColumns(L, ['寿限無寿限無五劫の擦り切れ海砂利水魚の水行末']);
    const n = Array.from(c[0].text).length;
    expect(c[0].top + c[0].size * n).toBeLessThanOrEqual(L.name.bottom + 1e-6);
  });
  it('空なら列なし', () => {
    expect(nameColumns(L, ['', ' '])).toEqual([]);
  });
});
