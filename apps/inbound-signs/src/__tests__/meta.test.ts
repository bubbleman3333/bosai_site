import { describe, expect, it } from 'vitest';
import { allowIndexing, esc, headTags, siteUrlOf } from '../../scripts/lib/meta.mjs';

const O = { title: 'T<>', description: 'D"&', themeColor: '#C8371F' };

describe('headTags（index.html に差し込むメタタグ）', () => {
  it('未設定: noindex、canonical・og:url・og:image なし', () => {
    const t = headTags({}, O);
    expect(t).toContain('<meta name="robots" content="noindex, nofollow" />');
    expect(t).toContain('<meta property="og:title" content="T&lt;&gt;" />');
    expect(t).toContain('content="D&quot;&amp;"');
    expect(t).toContain('<meta name="theme-color" content="#C8371F" />');
    expect(t).toContain('twitter:card');
    expect(t).not.toContain('canonical');
    expect(t).not.toContain('og:image');
  });

  it('VITE_SITE_URL あり: canonical・og:url・og:image を絶対 URL で出す。掲載は VITE_ALLOW_INDEXING=true のときだけ', () => {
    const t = headTags({ VITE_SITE_URL: 'https://signs.example.com' }, O);
    expect(t).toContain('<link rel="canonical" href="https://signs.example.com/" />');
    expect(t).toContain('<meta property="og:image" content="https://signs.example.com/og.png" />');
    expect(t).toContain('noindex');
    expect(headTags({ VITE_SITE_URL: 'https://signs.example.com', VITE_ALLOW_INDEXING: 'true' }, O)).toContain('content="index, follow"');
  });

  it('VITE_ALLOW_INDEXING=true でも本番 URL がなければ掲載しない。http: は本番値として扱わない', () => {
    expect(allowIndexing({ VITE_ALLOW_INDEXING: 'true' })).toBe(false);
    expect(allowIndexing({ VITE_ALLOW_INDEXING: 'true', VITE_SITE_URL: 'http://x.com' })).toBe(false);
    expect(siteUrlOf('https://x.com/a')).toBe('https://x.com/a/');
    expect(siteUrlOf('nope')).toBeNull();
    expect(esc('<a href="x">&</a>')).toBe('&lt;a href=&quot;x&quot;&gt;&amp;&lt;/a&gt;');
  });
});
