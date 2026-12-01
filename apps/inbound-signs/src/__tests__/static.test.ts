import { describe, expect, it } from 'vitest';
import { csp, headersFile, headersFor, parseHeaders, robotsTxt, sitemapXml } from '../../scripts/lib/static.mjs';

const SITE = 'https://signs.example.com';

describe('robots.txt（4 通り）', () => {
  it.each([
    [{}, 'Disallow: /'],
    [{ VITE_SITE_URL: SITE }, 'Disallow: /'],
    [{ VITE_ALLOW_INDEXING: 'true' }, 'Disallow: /'],
    [{ VITE_SITE_URL: SITE, VITE_ALLOW_INDEXING: 'true' }, `Allow: /\n\nSitemap: ${SITE}/sitemap.xml`],
  ])('%j', (env, expected) => {
    expect(robotsTxt(env)).toContain(expected);
  });
});

describe('sitemap.xml', () => {
  it('VITE_SITE_URL があるときだけ、トップと法務ページ 3 枚', () => {
    expect(sitemapXml({}, '2026-11-30')).toBeNull();
    const x = sitemapXml({ VITE_SITE_URL: SITE }, '2026-11-30')!;
    expect(x.match(/<url>/g)).toHaveLength(4);
    expect(x).toContain(`<loc>${SITE}/legal/privacy.html</loc>`);
  });
});

describe('CSP と _headers', () => {
  it('計測元は設定されたときだけ script-src・connect-src に入る（https のみ）', () => {
    expect(csp({})).toContain("script-src 'self';");
    expect(csp({})).not.toContain('plausible');
    const c = csp({ VITE_ANALYTICS_SRC: 'https://plausible.io/js/script.js' });
    expect(c).toContain("script-src 'self' https://plausible.io;");
    expect(c).toContain("connect-src 'self' https://plausible.io;");
    expect(csp({ VITE_ANALYTICS_SRC: 'http://evil.example/x.js' })).not.toContain('evil');
    expect(csp({ VITE_ANALYTICS_SRC: 'not a url' })).toBe(csp({}));
    for (const d of ["default-src 'self'", "img-src 'self' data:", "frame-ancestors 'none'", "form-action 'none'", "base-uri 'self'"]) expect(c).toContain(d);
  });

  it('_headers を解釈して、パスごとのヘッダーを返す', () => {
    const rules = parseHeaders(headersFile({}));
    const asset = headersFor(rules, '/assets/index-abc.js');
    expect(asset['Cache-Control']).toBe('public, max-age=31536000, immutable');
    expect(asset['X-Frame-Options']).toBe('DENY');
    expect(headersFor(rules, '/index.html')['Cache-Control']).toBe('no-cache');
    expect(headersFor(rules, '/sw.js')['Cache-Control']).toBe('no-cache');
    expect(headersFor(rules, '/robots.txt')['Content-Security-Policy']).toContain("default-src 'self'");
    expect(headersFor(rules, '/robots.txt')['Cache-Control']).toBeUndefined();
    expect(parseHeaders('# comment\n\n/x\n  A: 1\n')).toEqual([{ pattern: '/x', headers: { A: '1' } }]);
  });
});
