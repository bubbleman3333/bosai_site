import { escapeHtml } from './ogp.ts';

export interface SitemapEntry {
  loc: string;
  /** hreflang の対応ページ（自分自身もふくめる） */
  alternates?: { hreflang: string; href: string }[];
}

/** sitemap.xml（相性ページ・404・?me=1 は呼び出し側で入れない） */
export function buildSitemap(entries: SitemapEntry[]): string {
  const hasAlt = entries.some((e) => e.alternates?.length);
  const urls = entries.map((e) => {
    const alts = (e.alternates ?? [])
      .map((a) => `\n    <xhtml:link rel="alternate" hreflang="${escapeHtml(a.hreflang)}" href="${escapeHtml(a.href)}" />`)
      .join('');
    return `  <url>\n    <loc>${escapeHtml(e.loc)}</loc>${alts}\n  </url>`;
  });
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    `<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"${hasAlt ? ' xmlns:xhtml="http://www.w3.org/1999/xhtml"' : ''}>`,
    ...urls,
    '</urlset>',
    '',
  ].join('\n');
}

/** robots.txt。siteRoot は SITE_URL + BASE（末尾スラッシュあり） */
export function buildRobots(siteRoot: string): string {
  const base = new URL(siteRoot).pathname;
  return [
    'User-agent: *',
    'Allow: /',
    // OGP 画像の描画モードは検索に出さない
    `Disallow: ${base}*?og=`,
    '',
    `Sitemap: ${siteRoot}sitemap.xml`,
    '',
  ].join('\n');
}

export function websiteJsonLd(o: { name: string; url: string; description: string; inLanguage: string }) {
  return { '@context': 'https://schema.org', '@type': 'WebSite', ...o };
}

export function articleJsonLd(o: { headline: string; description: string; url: string; image: string; inLanguage: string; publisher?: string }) {
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    headline: o.headline,
    description: o.description,
    url: o.url,
    image: o.image,
    inLanguage: o.inLanguage,
    mainEntityOfPage: o.url,
    ...(o.publisher
      ? { author: { '@type': 'Organization', name: o.publisher }, publisher: { '@type': 'Organization', name: o.publisher } }
      : {}),
  };
}

/** ads.txt（AdSense）。client は ca-pub-XXXX または pub-XXXX */
export function buildAdsTxt(client: string): string {
  const pub = client.replace(/^ca-/, '');
  return `google.com, ${pub}, DIRECT, f08c47fec0942fa0\n`;
}
