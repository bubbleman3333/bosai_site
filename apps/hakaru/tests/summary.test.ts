import { describe, expect, it } from 'vitest';
import { DEFAULT_FORMAT } from '../src/core/format.ts';
import { DEFAULT_STATE, decodeHash } from '../src/core/state.ts';
import { summarize } from '../src/core/summary.ts';
import { ALL_PAGES, LANDINGS, sitemapXml } from '../src/site.ts';

const S = (h: string) => summarize(decodeHash(h, DEFAULT_STATE), DEFAULT_FORMAT);

describe('履歴の 1 行', () => {
  it('換算（入力した側が右でも左右の順で）・料理・サイズ・不動産', () => {
    expect(S('#v=convert&c=length&f=in&t=cm&x=12')).toBe('12 in = 30.48 cm');
    expect(S('#v=convert&c=length&f=in&t=cm&y=100')).toBe('39.37007874 in ≈ 100 cm');
    expect(S('#v=cook&ing=sugar&m=tbsp&a=2')).toBe('上白糖（砂糖） 大さじ 2 ≈ 18 g');
    expect(S('#v=size&k=shoe&g=men&s=us&z=9')).toContain('日本（cm） 27');
    expect(S('#v=size&k=ring&s=jp&z=9')).toContain('US 5');
    expect(S('#v=estate&tp=1000000')).toBe('坪単価 1,000,000 円 ≈ 平米単価 302,500 円');
  });
  it('換算できないときは残さない', () => {
    expect(summarize({ ...DEFAULT_STATE, conv: { ...DEFAULT_STATE.conv, x: 'abc' } }, DEFAULT_FORMAT)).toBeNull();
    expect(S('#v=convert&c=fuel&f=l100&t=kml&x=0')).toBeNull();
    expect(S('#v=size&k=shoe&g=men&s=jp&z=50')).toBeNull();
    expect(S('#v=table')).toBeNull();
  });
});

describe('ランディング', () => {
  it('12〜16 ページ・パスと id が重複しない・初期状態は正しい共有 URL', () => {
    expect(LANDINGS.length).toBeGreaterThanOrEqual(12);
    expect(LANDINGS.length).toBeLessThanOrEqual(16);
    expect(new Set(ALL_PAGES.map((p) => p.path)).size).toBe(ALL_PAGES.length);
    for (const p of ALL_PAGES) {
      const v = new URLSearchParams(p.init).get('v');
      expect(decodeHash(`#${p.init}`).view, p.id).toBe(v);
      expect(p.faq.length, p.id).toBeGreaterThanOrEqual(3);
      expect(p.title.length, p.id).toBeLessThanOrEqual(60);
      for (const t of p.tables) for (const r of t.rows) expect(r.every((c) => c && !c.includes('NaN')), `${p.id} ${t.caption}`).toBe(true);
    }
  });
  it('sitemap に全ページと規約', () => {
    const x = sitemapXml('https://example.com/h/', '2026-12-01');
    expect((x.match(/<url>/g) ?? []).length).toBe(ALL_PAGES.length + 2);
  });
});
