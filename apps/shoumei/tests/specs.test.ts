import { describe, expect, it } from 'vitest';
import { CUSTOM_ID, PAPERS, SPECS, customSpec, dpiLevel, findPaper, findSpec, headGuide, mmToPx, pxToMm, specLabel } from '../src/lib/specs.ts';

describe('サイズと mm→px', () => {
  it('各サイズの mm を dpi で px にする（四捨五入）', () => {
    const at = (id: string, dpi: number) => {
      const s = findSpec(id, { w: 30, h: 40 });
      return [mmToPx(s.w, dpi), mmToPx(s.h, dpi)];
    };
    expect(at('rirekisho', 300)).toEqual([354, 472]);
    expect(at('passport', 300)).toEqual([413, 531]);
    expect(at('mynumber', 350)).toEqual([482, 620]);
    expect(at('menkyo', 300)).toEqual([283, 354]);
    expect(at('menkyo', 350)).toEqual([331, 413]);
    expect(at('zairyu', 400)).toEqual([472, 630]);
    expect(at('visa-us', 300)).toEqual([602, 602]);
    expect(at('visa-cn', 300)).toEqual([390, 567]);
  });

  it('用紙の px（L 判・2L 判・はがき・A4）', () => {
    const px = (id: string, dpi: number) => [mmToPx(findPaper(id).w, dpi), mmToPx(findPaper(id).h, dpi)];
    expect(px('l', 300)).toEqual([1051, 1500]);
    expect(px('l', 350)).toEqual([1226, 1750]);
    expect(px('2l', 300)).toEqual([1500, 2102]);
    expect(px('hagaki', 300)).toEqual([1181, 1748]);
    expect(px('a4', 300)).toEqual([2480, 3508]);
    expect(pxToMm(1051, 300)).toBeCloseTo(88.98, 2);
  });

  it('規格の一覧: id が重複せず、出典と注意書きがあり、縦横が正しい', () => {
    expect(new Set(SPECS.map((s) => s.id)).size).toBe(SPECS.length);
    for (const s of SPECS) {
      expect(s.source.length, s.id).toBeGreaterThan(10);
      expect(s.note.length, s.id).toBeGreaterThan(5);
      expect(s.w).toBeGreaterThan(0);
      expect(s.h).toBeGreaterThanOrEqual(s.w);
    }
    expect(findSpec('passport', { w: 1, h: 1 })).toMatchObject({ w: 35, h: 45, head: [32, 36], top: [2, 6] });
    expect(findSpec('menkyo', { w: 1, h: 1 })).toMatchObject({ w: 24, h: 30 });
    expect(findSpec('zairyu', { w: 1, h: 1 })).toMatchObject({ w: 30, h: 40 });
    expect(findSpec('nai', { w: 1, h: 1 }).id).toBe('rirekisho');
    expect(PAPERS.map((p) => p.id)).toEqual(['l', '2l', 'hagaki', 'a4']);
  });

  it('自由サイズは 10〜120 mm に収める', () => {
    expect(customSpec(5, 500)).toMatchObject({ id: CUSTOM_ID, w: 10, h: 120 });
    expect(customSpec(Number.NaN, 45.26)).toMatchObject({ w: 30, h: 45.3 });
    expect(specLabel(customSpec(33, 48))).toBe('自由サイズ 縦48×横33mm');
  });

  it('頭頂とあごのガイド: パスポートは規格の値、無い規格は高さからの目安', () => {
    const p = headGuide(findSpec('passport', { w: 0, h: 0 }));
    expect(p).toEqual({ top: [2, 6], chin: [34, 42], estimated: false });
    const r = headGuide(findSpec('rirekisho', { w: 0, h: 0 }));
    expect(r.estimated).toBe(true);
    expect(r.top[0]).toBeCloseTo(3.2);
    expect(r.chin[1]).toBeLessThan(40);
    const v = headGuide(findSpec('visa-us', { w: 0, h: 0 }));
    expect(v.chin[0] - v.top[0]).toBeCloseTo(25);
  });

  it('dpi の目安', () => {
    expect(dpiLevel(350)).toBe('good');
    expect(dpiLevel(300)).toBe('good');
    expect(dpiLevel(250)).toBe('fair');
    expect(dpiLevel(120)).toBe('low');
  });
});

import { readFileSync } from 'node:fs';
import { OTHER_TOOLS } from '../src/otherTools.ts';
import { RETENTION } from '../src/retention/config.ts';

describe('ほかの無料ツール', () => {
  it('ラベルは Dougubako の一覧（apps/dougubako/src/data/tools.ts）と同じ文字', () => {
    const src = readFileSync(new URL('../../dougubako/src/data/tools.ts', import.meta.url), 'utf8');
    for (const t of OTHER_TOOLS) {
      const m = new RegExp(`id: '${t.id}',[\\s\\S]*?label: '([^']+)'`).exec(src);
      expect(m?.[1], t.id).toBe(t.label);
    }
    expect(OTHER_TOOLS.map((t) => t.id)).toEqual(['rireki', 'chijimi', 'atena']);
    expect(RETENTION.id).toBe('shoumei');
  });
});
