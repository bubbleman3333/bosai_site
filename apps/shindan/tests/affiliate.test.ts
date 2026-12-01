import { describe, expect, it } from 'vitest';
import { affiliateLinks } from '../src/lib/affiliate';

describe('affiliateLinks', () => {
  it('設定が無ければ空（プレースホルダ）', () => {
    expect(affiliateLinks('双眼鏡', {})).toEqual([]);
  });

  it('Amazon の検索リンク（エンコード）', () => {
    const [a] = affiliateLinks('ラッピング袋・OPP 袋', { amazonTag: 'abc-22' });
    expect(a.provider).toBe('amazon');
    const u = new URL(a.href);
    expect(u.origin + u.pathname).toBe('https://www.amazon.co.jp/s');
    expect(u.searchParams.get('k')).toBe('ラッピング袋・OPP 袋');
    expect(u.searchParams.get('tag')).toBe('abc-22');
    expect(a.href).not.toMatch(/[ ・]/);
  });

  it('楽天も並ぶ', () => {
    const links = affiliateLinks('双眼鏡', { amazonTag: 'abc-22', rakutenAffId: '12ab.34cd' });
    expect(links.map((l) => l.provider)).toEqual(['amazon', 'rakuten']);
    const r = new URL(links[1].href);
    expect(r.origin).toBe('https://hb.afl.rakuten.co.jp');
    expect(r.pathname).toBe('/hgc/12ab.34cd/');
    expect(r.searchParams.get('pc')).toBe('https://search.rakuten.co.jp/search/mall/%E5%8F%8C%E7%9C%BC%E9%8F%A1/');
  });

  it('上書き表の URL を優先', () => {
    const links = affiliateLinks('双眼鏡', { amazonTag: 'abc-22' }, { 双眼鏡: { amazon: 'https://www.amazon.co.jp/dp/X?tag=abc-22' } });
    expect(links[0].href).toBe('https://www.amazon.co.jp/dp/X?tag=abc-22');
  });
});
