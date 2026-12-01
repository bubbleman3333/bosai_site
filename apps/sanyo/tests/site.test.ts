import { describe, expect, it } from 'vitest';
import { ALL_PAGES, LANDINGS, LEGAL_PAGES, TOP, headHtml, mailtoHref, renderPage, robotsTxt, seoBodyHtml, sitemapXml, footerHtml, contactHtml } from '../src/site.ts';
import { TOOLS } from '../src/meta.ts';

const SITE = 'https://bubbleman3333.github.io/bosai_site/sanyo/';
const TEMPLATE = '<head><!--HEAD--></head><section><!--HERO--></section><div id="app" data-page="top"></div><div><!--SEO_BODY--></div>';

describe('ページの定義', () => {
  it('title・description はページごとに重複しない', () => {
    expect(new Set(ALL_PAGES.map((p) => p.title)).size).toBe(ALL_PAGES.length);
    expect(new Set(ALL_PAGES.map((p) => p.description)).size).toBe(ALL_PAGES.length);
    expect(new Set(ALL_PAGES.map((p) => p.id)).size).toBe(ALL_PAGES.length);
    expect(new Set(ALL_PAGES.map((p) => p.path)).size).toBe(ALL_PAGES.length);
  });
  it('FAQ は 3 件以上、計算式・使い方がある', () => {
    for (const p of ALL_PAGES) {
      expect(p.faq.length, p.id).toBeGreaterThanOrEqual(3);
      expect(p.formula.length, p.id).toBeGreaterThan(0);
      expect(p.steps.length, p.id).toBeGreaterThan(0);
    }
  });
  it('パスは末尾 / で、主要な用途のページがそろっている', () => {
    for (const p of LANDINGS) expect(p.path).toMatch(/^[a-z0-9-]+\/$/);
    const paths = LANDINGS.map((p) => p.path);
    for (const want of ['shohizei/', 'zeikomi-zeinuki/', 'waribiki/', 'tedori/', 'loan/', 'tsumitate/', 'jikyu-gesshu/', 'percent/', 'tanka-hikaku/', 'warikan/', 'invoice/', 'kuriage-hensai/', 'hiwari/', 'furusato-nozei/', 'nenmatsu-chousei/', 'iryouhi-koujo/', 'jutaku-loan-koujo/'])
      expect(paths).toContain(want);
  });
  it('ページのツールは実在し、すべてのツールにページがある', () => {
    const ids = TOOLS.map((t) => t.id);
    for (const p of ALL_PAGES) expect(ids).toContain(p.tool);
    for (const id of ids) expect(LANDINGS.some((p) => p.tool === id)).toBe(true);
  });
});

describe('生成する HTML', () => {
  it('sitemap.xml にすべての URL', () => {
    const xml = sitemapXml(SITE, '2026-12-01');
    for (const p of [...ALL_PAGES, ...LEGAL_PAGES]) expect(xml).toContain(`<loc>${SITE}${p.path}</loc>`);
    expect(xml.match(/<loc>/g)).toHaveLength(ALL_PAGES.length + LEGAL_PAGES.length);
  });
  it('robots.txt', () => {
    expect(robotsTxt(SITE, false)).toContain(`Sitemap: ${SITE}sitemap.xml`);
    expect(robotsTxt(SITE, true)).toBe('User-agent: *\nDisallow: /\n');
  });
  it('renderPage でプレースホルダーがすべて置換される', () => {
    for (const p of ALL_PAGES) {
      const html = renderPage(TEMPLATE, p, { siteUrl: SITE, base: '/bosai_site/sanyo/', noindex: false });
      expect(html).not.toMatch(/<!--(HEAD|HERO|SEO_BODY)-->/);
      expect(html).toContain(`data-page="${p.id}" data-tool="${p.tool}"`);
      expect(html).toContain(`<link rel="canonical" href="${SITE}${p.path}">`);
      if (p.init) expect(html).toContain('data-init="');
    }
  });
  it('JSON-LD は JSON として読める（トップ: WebApplication、ランディング: BreadcrumbList）', () => {
    for (const p of ALL_PAGES) {
      const head = headHtml({ siteUrl: SITE, path: p.path, title: p.title, description: p.description, noindex: false, page: p });
      const ld = [...head.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/g)].map((m) => JSON.parse(m[1]));
      expect(ld.map((x) => x['@type'])).toEqual(p === TOP ? ['WebApplication', 'FAQPage'] : ['BreadcrumbList', 'FAQPage']);
      expect(ld[1].mainEntity).toHaveLength(p.faq.length);
    }
  });
  it('mailto はメールが空なら空、フッターは準備中', () => {
    expect(mailtoHref('', 'x')).toBe('');
    expect(mailtoHref('a@example.com', '件名')).toBe('mailto:a@example.com?subject=%E4%BB%B6%E5%90%8D');
    expect(footerHtml('/', '', 2026)).toContain('お問い合わせ（準備中）');
    expect(footerHtml('/', 'a@example.com', 2026)).toContain('href="mailto:a@example.com');
    expect(footerHtml('/', '', 2026)).toContain('【運営者名】');
    expect(contactHtml('')).toBe('【連絡先】');
  });
  it('手取りのページに前提の表と「要確認」', () => {
    const p = LANDINGS.find((x) => x.path === 'tedori/')!;
    const html = seoBodyHtml(p, '/');
    expect(html).toContain('要確認');
    expect(html).toContain('計算の前提（2026 年（令和 8 年））');
    expect(html).toContain('健康保険料率');
  });
  it('年末の税金のページに前提の表（出典・時点・要確認）と概算の注意', () => {
    for (const path of ['furusato-nozei/', 'nenmatsu-chousei/', 'iryouhi-koujo/', 'jutaku-loan-koujo/']) {
      const p = LANDINGS.find((x) => x.path === path)!;
      expect(p.tool).toBe('zeikin');
      expect(p.init?.mode).toBeTruthy();
      const html = seoBodyHtml(p, '/');
      for (const w of ['計算の前提（2026 年分（令和 8 年分））', '総務省', '国税庁', '要確認', '2026 年 12 月 1 日確認', '税務署・自治体・税理士にご確認ください']) expect(html, `${path} ${w}`).toContain(w);
    }
    const furusato = LANDINGS.find((x) => x.path === 'furusato-nozei/')!;
    expect(furusato.title).toContain('ふるさと納税 上限 計算');
    expect(seoBodyHtml(furusato, '/')).toContain('12 月 31 日');
    expect(LANDINGS.find((x) => x.path === 'jutaku-loan-koujo/')!.title).toContain('2022〜2026 年入居');
  });
  it('各ページに計算式・使い方・送信しない・FAQ・免責・関連リンク', () => {
    for (const p of ALL_PAGES) {
      const html = seoBodyHtml(p, '/b/');
      for (const h of ['計算式', '使い方', '入力した内容は外部に送信しません', 'よくある質問', '計算結果は概算です']) expect(html, `${p.id} ${h}`).toContain(h);
      expect(html.match(/<li><a href="\/b\//g)).toHaveLength(ALL_PAGES.length - 1);
    }
  });
});
