import { describe, expect, it } from 'vitest';
import { articleJsonLd, buildAdsTxt, buildRobots, buildSitemap } from '../src/lib/seo';
import { buildStaticPages } from '../src/lib/staticPages';
import { renderHtml } from '../src/lib/ogp';

describe('seo', () => {
  it('sitemap', () => {
    const xml = buildSitemap([{ loc: 'https://e.test/' }, { loc: 'https://e.test/t/a-b/?x=1&y=2' }]);
    expect(xml).toContain('<loc>https://e.test/</loc>');
    expect(xml).toContain('<loc>https://e.test/t/a-b/?x=1&amp;y=2</loc>');
    expect(xml).not.toContain('xhtml');
    const alt = buildSitemap([{ loc: 'https://e.test/', alternates: [{ hreflang: 'ja', href: 'https://e.test/' }, { hreflang: 'en', href: 'https://e.test/en/' }] }]);
    expect(alt).toContain('xmlns:xhtml="http://www.w3.org/1999/xhtml"');
    expect(alt).toContain('<xhtml:link rel="alternate" hreflang="en" href="https://e.test/en/" />');
  });

  it('robots: 全許可＋ Sitemap の絶対 URL、?og= を除外。サブパス対応', () => {
    expect(buildRobots('https://e.test/')).toBe('User-agent: *\nAllow: /\nDisallow: /*?og=\n\nSitemap: https://e.test/sitemap.xml\n');
    expect(buildRobots('https://e.test/shindan/')).toContain('Disallow: /shindan/*?og=');
    expect(buildRobots('https://e.test/shindan/')).toContain('Sitemap: https://e.test/shindan/sitemap.xml');
  });

  it('JSON-LD は </script> で閉じられないようにエスケープ', () => {
    const tpl = '<html lang="ja"><head><title>x</title><!--SHINDAN_META--></head></html>';
    const html = renderHtml(tpl, {
      title: 't', description: 'd', url: 'https://e.test/', image: 'https://e.test/og.png', type: 'article',
      jsonLd: articleJsonLd({ headline: '</script><b>', description: 'd', url: 'https://e.test/', image: 'i', inLanguage: 'ja', publisher: 'p' }),
    });
    expect(html).toContain('<script type="application/ld+json">');
    expect(html).not.toContain('</script><b>');
    expect(html).toContain('\\u003c/script>');
  });

  it('ads.txt は AdSense の設定があるときだけ', () => {
    expect(buildAdsTxt('ca-pub-123')).toBe('google.com, pub-123, DIRECT, f08c47fec0942fa0\n');
    const tpl = '<html lang="ja"><head><title>x</title><!--SHINDAN_META--></head></html>';
    expect(buildStaticPages(tpl, 'https://e.test/', {}).files['ads.txt']).toBeUndefined();
    expect(buildStaticPages(tpl, 'https://e.test/', { VITE_ADSENSE_CLIENT: 'ca-pub-9' }).files['ads.txt']).toContain('pub-9');
  });

  it('本番 URL で仮の文字が残っていると警告', () => {
    const tpl = '<html lang="ja"><head><title>x</title><!--SHINDAN_META--></head></html>';
    expect(buildStaticPages(tpl, 'https://e.test/', {}).warnings.join()).toMatch(/仮の文字/);
    expect(buildStaticPages(tpl, 'https://e.test/', { VITE_OPERATOR_NAME: 'a', VITE_CONTACT_URL: 'mailto:a@e.test' }).warnings).toEqual([]);
  });
});
