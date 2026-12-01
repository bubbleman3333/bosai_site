import { describe, expect, it } from 'vitest';
import { ALL_PAGES, crumbsOf, footerHtml, headHtml, LANDINGS, normalizeBase, normalizeSiteUrl, renderPage, resolvePage, robotsTxt, sitemapXml, TOP } from '../src/site.ts';
import { fromQuery, HISTORY_LIMIT, pushHistory, toQuery, type HistoryItem } from '../src/lib/storage.ts';

const SITE = 'https://example.com/hizuke/';

describe('サイト生成', () => {
  it('ページの数と、パスの重複なし', () => {
    expect(LANDINGS.map((p) => p.path)).toEqual(['nissu/', 'nanichigo/', 'eigyoubi/', 'kigen/', 'nenrei/', 'gakunen/', 'wareki/', 'jikan/', 'shukujitsu/', 'nenrei-hayamihyou/', 'wareki-hayamihyou/']);
    const paths = ALL_PAGES.map((p) => p.path);
    expect(new Set(paths).size).toBe(paths.length);
    expect(ALL_PAGES.length).toBe(1 + 11 + 16 + 8);
    for (const p of ALL_PAGES) {
      expect(p.title.length, p.id).toBeLessThanOrEqual(70);
      expect(p.description.length, p.id).toBeGreaterThan(40);
      expect(p.faq.length, p.id).toBeGreaterThanOrEqual(2);
    }
  });
  it('今年の値を埋める（年齢早見表）', () => {
    const p = resolvePage(LANDINGS.find((x) => x.id === 'nenrei-hayamihyou')!, 2027);
    expect(p.title).toBe('年齢早見表 2027年（令和9年）生まれ年・和暦・干支・数え年｜Hizuke');
    expect(p.h1).toBe('年齢早見表（2027年）');
    expect(p.extra!('/b/')).toContain('2027年（令和9年）の年齢早見表');
  });
  it('head: canonical・OGP・構造化データ（< をエスケープ）', () => {
    const h = headHtml({ siteUrl: SITE, path: 'kigen/', title: 'T', description: 'D', noindex: false, page: LANDINGS.find((x) => x.id === 'kigen') });
    expect(h).toContain(`<link rel="canonical" href="${SITE}kigen/">`);
    expect(h).toContain('"@type":"BreadcrumbList"');
    expect(h).toContain('"@type":"FAQPage"');
    expect(h).not.toMatch(/<script[^>]*>[^<]*<(?!\/script)/);
    expect(headHtml({ siteUrl: SITE, path: '', title: 'T', description: 'D', noindex: true, page: TOP })).toContain('noindex,nofollow');
  });
  it('パンくず', () => {
    const p = ALL_PAGES.find((x) => x.id === 'shukujitsu-2027')!;
    expect(crumbsOf(p).map((c) => c.id)).toEqual(['shukujitsu', 'shukujitsu-2027']);
    expect(crumbsOf(TOP)).toEqual([]);
  });
  it('テンプレートを埋める', () => {
    const t = '<!--HEAD--><!--HERO--><div id="app" data-page="top"></div><!--SEO_BODY-->';
    const html = renderPage(t, ALL_PAGES.find((x) => x.id === 'nenrei-hayamihyou-2030')!, { siteUrl: SITE, base: '/hizuke/', noindex: false, year: 2026 });
    expect(html).toContain('data-page="nenrei-hayamihyou-2030" data-tool="nenrei" data-init="{&quot;on&quot;:&quot;2030-12-31&quot;}"');
    expect(html).toContain('<h1 id="hero-h">2030年（令和12年）の年齢早見表</h1>');
    expect(html).toContain('<span aria-current="page">2030年</span>');
    expect(html).not.toContain('<!--');
  });
  it('sitemap・robots・フッター', () => {
    const sm = sitemapXml(SITE, '2026-12-01');
    expect(sm.match(/<url>/g)!.length).toBe(ALL_PAGES.length + 2);
    expect(robotsTxt(SITE, false)).toContain(`Sitemap: ${SITE}sitemap.xml`);
    expect(robotsTxt(SITE, true)).toBe('User-agent: *\nDisallow: /\n');
    expect(footerHtml('/h/', '', 2026)).toContain('お問い合わせ（準備中）');
    expect(footerHtml('/h/', 'a@b.jp', 2026)).toContain('mailto:a@b.jp?subject=');
    expect(normalizeSiteUrl('https://x.jp/a')).toBe('https://x.jp/a/');
    expect(normalizeBase('a/b')).toBe('/a/b/');
  });
});

describe('履歴と URL', () => {
  it('同じ条件は先頭に移し、上限で切る', () => {
    let h: HistoryItem[] = [];
    h = pushHistory(h, { tool: 'nissu', params: { a: '1' }, summary: 'x' }, 1);
    h = pushHistory(h, { tool: 'nissu', params: { a: '2' }, summary: 'y' }, 2);
    h = pushHistory(h, { tool: 'nissu', params: { a: '1' }, summary: 'x2' }, 3);
    expect(h.map((x) => x.summary)).toEqual(['x2', 'y']);
    for (let i = 0; i < 40; i++) h = pushHistory(h, { tool: 'jikan', params: { n: String(i) }, summary: String(i) }, 10 + i);
    expect(h.length).toBe(HISTORY_LIMIT);
  });
  it('URL の ? 以降', () => {
    const q = toQuery('kigen', { start: '2026-12-01', title: '転居届 & 住民票', empty: '' });
    expect(q).toBe('t=kigen&start=2026-12-01&title=%E8%BB%A2%E5%B1%85%E5%B1%8A+%26+%E4%BD%8F%E6%B0%91%E7%A5%A8');
    expect(fromQuery(`?${q}`)).toEqual({ tool: 'kigen', params: { start: '2026-12-01', title: '転居届 & 住民票' } });
  });
});
