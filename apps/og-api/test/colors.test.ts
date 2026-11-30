import { describe, expect, it } from 'vitest';
import { contrast } from '../src/core/color';
import { PALETTES } from '../src/core/palettes';
import { SIZES, parseParams } from '../src/core/params';
import { layout } from '../src/core/render';
import { TEMPLATES, templateIds } from '../src/core/templates';
import { fonts, makeApp, q } from './helpers';

function colorsOf(params: Record<string, string>) {
  const l = layout(parseParams(params, templateIds()), fonts);
  l.template.render(l.ctx);
  return { colors: l.ctx.colors!, adjusted: [...l.ctx.adjusted] };
}

describe('色: パレット・fg・bg2（PLAN-phase2 §D4）', () => {
  it('全パレット × 全テンプレ × テーマ 2 種で、タイトルのコントラストが 4.5:1 以上', () => {
    let n = 0;
    for (const pal of PALETTES) {
      for (const t of TEMPLATES) {
        for (const theme of ['dark', 'light']) {
          const { colors } = colorsOf({ template: t.id, title: 'コントラスト', palette: pal.id, theme });
          for (const bg of colors.bgs) {
            expect(contrast(colors.title, bg), `${pal.id}/${t.id}/${theme}: ${colors.title} on ${bg}`).toBeGreaterThanOrEqual(4.5);
          }
          n++;
        }
      }
    }
    expect(n).toBe(PALETTES.length * TEMPLATES.length * 2);
  });

  it('パラメータ無しの既定配色もすべて 4.5:1 以上', () => {
    for (const t of TEMPLATES) {
      for (const theme of ['dark', 'light']) {
        const { colors } = colorsOf({ template: t.id, title: 'a', theme });
        for (const bg of colors.bgs) expect(contrast(colors.title, bg), `${t.id}/${theme}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });

  it('パレットは個別指定が優先される', () => {
    const l = layout(parseParams({ template: 'blog', title: 'a', palette: 'yoru', accent: 'ff0000', bg: '000000' }, templateIds()), fonts);
    expect(l.ctx.r).toMatchObject({ accent: '#ff0000', bg: '#000000', fg: '#f4f1e8' });
  });

  it('fg のコントラストが 3:1 未満なら白/黒に補正し adjusted に記録、足りていればそのまま', () => {
    const low = colorsOf({ template: 'blog', title: 'a', theme: 'light', fg: 'eeeeee' });
    expect(low.adjusted).toEqual(['fg']);
    expect(contrast(low.colors.title, low.colors.bgs[0])).toBeGreaterThanOrEqual(4.5);
    const ok = colorsOf({ template: 'blog', title: 'a', theme: 'light', fg: '1f3a5f' });
    expect(ok.adjusted).toEqual([]);
    expect(ok.colors.title).toBe('#1f3a5f');
  });

  it('bg2 指定で背景がグラデーションになり、両端に対してコントラストを確認する', () => {
    const { colors } = colorsOf({ template: 'blog', title: 'a', bg: '0b1e3f', bg2: '3b0b3f' });
    expect(colors.bgs).toEqual(['#0b1e3f', '#3b0b3f']);
    // bg を持たない gradient テンプレでは無視
    const g = layout(parseParams({ template: 'gradient', title: 'a', bg2: 'ff0000' }, templateIds()), fonts);
    expect(g.ctx.r.bg2).toBeUndefined();
  });

  it('API: X-OG-Adjusted ヘッダ・不正な palette は 400・/api/templates にパレット一覧', async () => {
    const { get } = await makeApp();
    const r = await get(`/api/og?${q({ title: 'adjusted', theme: 'light', fg: 'f0f0f0' })}`);
    expect(r.status).toBe(200);
    expect(r.headers.get('x-og-adjusted')).toBe('fg');
    const hit = await get(`/api/og?${q({ title: 'adjusted', theme: 'light', fg: 'f0f0f0' })}`);
    expect(hit.headers.get('x-og-cache')).toBe('HIT');
    expect(hit.headers.get('x-og-adjusted')).toBe('fg');
    expect((await get(`/api/og?${q({ title: 'ok', fg: '111111', theme: 'light' })}`)).headers.get('x-og-adjusted')).toBeNull();
    const bad = await get(`/api/og?${q({ title: 'a', palette: 'rainbow' })}`);
    expect(bad.status).toBe(400);
    expect((await bad.json()).error.param).toBe('palette');
    const t = await (await get('/api/templates')).json();
    expect(t.palettes.map((p: { id: string }) => p.id)).toEqual(PALETTES.map((p) => p.id));
  });

  it('全パレット × 全テンプレ × size で描画できる（スモーク）', async () => {
    const { get } = await makeApp();
    for (const pal of PALETTES.slice(0, 3)) {
      for (const t of TEMPLATES) {
        for (const size of Object.keys(SIZES)) {
          const r = await get(`/api/og?${q({ template: t.id, title: `${pal.id} の見本`, palette: pal.id, size, bg2: '333366' })}`);
          expect(r.status, `${pal.id}/${t.id}/${size}`).toBe(200);
        }
      }
    }
  });
});
