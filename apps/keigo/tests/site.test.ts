import { describe, expect, it } from 'vitest';
import { ALL_PAGES, LANDINGS, footerHtml, renderPage, sitemapXml } from '../src/site.ts';
import { checkText } from '../src/lib/check.ts';

describe('サイトのデータ', () => {
  it('ランディングは 16 ページで path は重複しない', () => {
    expect(LANDINGS).toHaveLength(16);
    expect(new Set(ALL_PAGES.map((p) => p.path)).size).toBe(ALL_PAGES.length);
    for (const p of LANDINGS) expect(p.path).toMatch(/^[a-z-]+\/$/);
  });

  it('メールの例文・言葉の一覧の例文（静的 HTML）にはチェックが出ない（「×」を含む直し方の例は除く）', () => {
    for (const p of ALL_PAGES)
      for (const s of p.samples) {
        if (s.text.includes('×') || p.id === 'keigo-check') continue;
        expect(checkText(s.text).map((f) => f.text), `${p.path} ${s.h}`).toEqual([]);
        expect(s.text, `${p.path} ${s.h}`).not.toMatch(/【(相手|自分)/);
      }
  });

  it('メールアドレスはソースに入らず、引数で渡したときだけフッターに出る', () => {
    expect(footerHtml('/k/', '', 2026)).toContain('お問い合わせ（準備中）');
    expect(footerHtml('/k/', 'a@example.com', 2026)).toContain('mailto:a@example.com');
    const html = renderPage('<!--HEAD--><!--HERO--><div id="app" data-page="top"></div><!--SEO_BODY-->', LANDINGS.find((p) => p.id === 'ryoukai-shoushi')!, { siteUrl: 'https://x/', base: '/k/', noindex: false });
    expect(html).toContain('data-q="了解"');
    expect(sitemapXml('https://x/', '2026-12-01')).toContain('<loc>https://x/iikae/</loc>');
  });
});
