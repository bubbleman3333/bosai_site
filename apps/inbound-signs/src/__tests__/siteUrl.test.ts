import { describe, expect, it } from 'vitest';
import { parseSiteUrl, resolveBaseUrl } from '../lib/siteUrl';

const loc = { origin: 'https://preview-abc.pages.dev', pathname: '/index.html' };

describe('resolveBaseUrl', () => {
  it('未設定なら今のページ', () => {
    expect(resolveBaseUrl({}, loc)).toBe('https://preview-abc.pages.dev/index.html');
    expect(resolveBaseUrl({ VITE_SITE_URL: '  ' }, loc)).toBe('https://preview-abc.pages.dev/index.html');
  });

  it('設定されていればそれ。末尾スラッシュを補う', () => {
    expect(resolveBaseUrl({ VITE_SITE_URL: 'https://signs.example.com' }, loc)).toBe('https://signs.example.com/');
    expect(resolveBaseUrl({ VITE_SITE_URL: 'https://example.com/app' }, loc)).toBe('https://example.com/app/');
    expect(resolveBaseUrl({ VITE_SITE_URL: 'https://example.com/app/' }, loc)).toBe('https://example.com/app/');
  });

  it('http: や不正な URL、クエリ・ハッシュ付きは未設定扱い', () => {
    for (const bad of ['http://example.com/', 'example.com', 'ftp://x/', 'https://example.com/?a=1', 'https://example.com/#x', 'javascript:alert(1)']) {
      expect(parseSiteUrl(bad)).toBeNull();
      expect(resolveBaseUrl({ VITE_SITE_URL: bad }, loc)).toBe('https://preview-abc.pages.dev/index.html');
    }
  });
});
