/** ページの組み立て・構造化データ・sitemap・RSS */
import { describe, expect, it } from 'vitest';
import { loadArticles } from '../src/lib/content.ts';
import { renderMarkdown } from '../src/lib/markdown.ts';
import { matches } from '../src/search.ts';
import { buildPages, defaultAppsRoot, normalizeBase, normalizeSiteUrl, renderPage, robotsTxt, rssXml, sitemapXml, type SiteOpts } from '../src/site.ts';

const articles = loadArticles();
const o: SiteOpts = {
  siteUrl: 'https://bubbleman3333.github.io/bosai_site/guide/',
  base: '/bosai_site/guide/',
  appsRoot: '/bosai_site/',
  noindex: false,
  email: 'contact@example.com',
  year: 2026,
  buildDate: '2026-12-01',
  ogSlugs: new Set([articles[0].slug]),
};
const pages = buildPages(o, articles);
const TEMPLATE = '<html><head><!--HEAD--></head><body><!--BODY--></body></html>';
const ld = (html: string) => [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]));

describe('URL の設定', () => {
  it('公開 URL から base とアプリのルートを決める', () => {
    expect(normalizeSiteUrl(undefined)).toBe('https://bubbleman3333.github.io/bosai_site/guide/');
    expect(normalizeSiteUrl('https://example.com/g')).toBe('https://example.com/g/');
    expect(normalizeBase('bosai_site/guide')).toBe('/bosai_site/guide/');
    expect(defaultAppsRoot('https://bubbleman3333.github.io/bosai_site/guide/')).toBe('/bosai_site/');
    expect(defaultAppsRoot('https://example.com/guide/')).toBe('/');
  });
});

describe('記事ページ', () => {
  const a = articles[0];
  const p = pages.find((x) => x.path === `${a.slug}/`)!;
  const html = renderPage(TEMPLATE, p, o);

  it('Article・FAQPage・BreadcrumbList の構造化データ', () => {
    const data = ld(html);
    const art = data.find((d) => d['@type'] === 'Article');
    expect(art.headline).toBe(a.title);
    expect(art.datePublished).toBe(`${a.published}T09:00:00+09:00`);
    expect(art.dateModified).toBe(`${a.updated}T09:00:00+09:00`);
    expect(art.image[0]).toBe(`${o.siteUrl}og/${a.slug}.png`);
    expect(art.mainEntityOfPage['@id']).toBe(`${o.siteUrl}${a.slug}/`);
    const faq = data.find((d) => d['@type'] === 'FAQPage');
    expect(faq.mainEntity).toHaveLength(a.faq.length);
    expect(faq.mainEntity[0]).toEqual({ '@type': 'Question', name: a.faq[0].q, acceptedAnswer: { '@type': 'Answer', text: a.faq[0].a } });
    const bc = data.find((d) => d['@type'] === 'BreadcrumbList');
    expect(bc.itemListElement.map((i: { position: number }) => i.position)).toEqual([1, 2, 3]);
    expect(bc.itemListElement[2].item).toBe(`${o.siteUrl}${a.slug}/`);
  });

  it('canonical・OGP・パンくず・目次・更新日', () => {
    expect(html).toContain(`<link rel="canonical" href="${o.siteUrl}${a.slug}/">`);
    expect(html).toContain(`<meta property="og:image" content="${o.siteUrl}og/${a.slug}.png">`);
    expect(html).toContain('aria-label="パンくずリスト"');
    expect(html).toContain('<summary id="toc-title">目次</summary>');
    expect(html).toContain(`<time datetime="${a.updated}">`);
    expect(html).toMatch(/<h1>[^<]+<\/h1>/);
  });

  it('OGP 画像が無い記事はサイト共通の画像', () => {
    const b = articles[1];
    const html2 = renderPage(TEMPLATE, pages.find((x) => x.path === `${b.slug}/`)!, o);
    expect(html2).toContain(`<meta property="og:image" content="${o.siteUrl}og.png">`);
  });

  it('JSON-LD に </script> を閉じる文字列が混ざらない', () => {
    for (const pg of pages) for (const j of pg.jsonLd) expect(JSON.stringify(j).replace(/</g, '\\u003c')).not.toContain('</');
  });
});

describe('フッター', () => {
  it('お問い合わせはビルド時のメールアドレス、無ければ準備中', () => {
    const html = renderPage(TEMPLATE, pages[0], o);
    expect(html).toContain('mailto:contact@example.com?subject=');
    expect(html).toContain('href="/bosai_site/tools/"');
    expect(html).toContain('/bosai_site/guide/terms/');
    expect(html).toContain('/bosai_site/guide/privacy/');
    const html2 = renderPage(TEMPLATE, buildPages({ ...o, email: '' }, articles)[0], { ...o, email: '' });
    expect(html2).not.toContain('mailto:');
    expect(html2).toContain('お問い合わせ（準備中）');
  });
  it('規約の運営者名は【運営者名】のまま', () => {
    const terms = pages.find((p) => p.path === 'terms/')!;
    expect(terms.bodyHtml).toContain('【運営者名】');
  });
});

describe('sitemap・robots・RSS', () => {
  const sm = sitemapXml(o, pages);
  it('sitemap にトップ・全記事・カテゴリがあり、404 と noindex のタグは無い', () => {
    expect(sm).toContain(`<loc>${o.siteUrl}</loc>`);
    for (const a of articles) expect(sm).toContain(`<loc>${o.siteUrl}${a.slug}/</loc>\n    <lastmod>${a.updated}</lastmod>`);
    expect(sm).toContain(`${o.siteUrl}category/okane/`);
    expect(sm).not.toContain('404');
    for (const p of pages.filter((x) => x.noindex)) expect(sm).not.toContain(`<loc>${o.siteUrl}${p.path}</loc>`);
  });
  it('robots.txt', () => {
    expect(robotsTxt(o)).toContain(`Sitemap: ${o.siteUrl}sitemap.xml`);
    expect(robotsTxt({ ...o, noindex: true })).toContain('Disallow: /');
  });
  it('RSS に全記事が入る', () => {
    const rss = rssXml(o, articles);
    expect(rss.match(/<item>/g)).toHaveLength(Math.min(50, articles.length));
    expect(rss).toContain(`<atom:link href="${o.siteUrl}feed.xml"`);
    expect(rss).toMatch(/<pubDate>\w{3}, \d{2} \w{3} \d{4} 00:00:00 \+0000<\/pubDate>/);
  });
  it('ページのパスは重複しない', () => {
    expect(new Set(pages.map((p) => p.path)).size).toBe(pages.length);
  });
});

describe('Markdown', () => {
  const ctx = { base: '/g/', appsRoot: '/a/', slugs: new Set(['x']) };
  it('見出しに id、表は横スクロールの枠、生 HTML はエスケープ', () => {
    const r = renderMarkdown('## 手順\n\n### 細かく\n\n| a | b |\n|---|---|\n| 1 | 2 |\n\n<script>alert(1)</script>\n', ctx);
    expect(r.toc).toEqual([
      { id: 's1', text: '手順', depth: 2 },
      { id: 's2', text: '細かく', depth: 3 },
    ]);
    expect(r.html).toContain('<div class="table-wrap"');
    expect(r.html).not.toContain('<script>');
  });
  it('::tool はカード、tool: と article: はリンク', () => {
    const r = renderMarkdown('[計算](tool:sanyo/shohizei/) と [記事](article:x)\n\n::tool sanyo/warikan/ 割り勘する\n', ctx);
    expect(r.html).toContain('href="/a/sanyo/shohizei/"');
    expect(r.html).toContain('href="/g/x/"');
    expect(r.html).toContain('class="tool-cta"');
    expect(r.html).toContain('href="/a/sanyo/warikan/"');
  });
});

describe('検索', () => {
  it('空白区切りの全語を含むものに一致（全角・大文字の違いは無視）', () => {
    expect(matches('消費税の計算方法と端数処理', '消費税 端数')).toBe(true);
    expect(matches('PDF の結合', 'ｐｄｆ　結合')).toBe(true);
    expect(matches('PDF の結合', 'PDF 分割')).toBe(false);
    expect(matches('なんでも', '  ')).toBe(true);
  });
});
