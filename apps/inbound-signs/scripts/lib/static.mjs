// ビルド後に dist/ へ書き出す robots.txt・sitemap.xml・_headers（Cloudflare Pages 形式）。純粋関数。
import { allowIndexing, siteUrlOf } from './meta.mjs';

export const LEGAL_PAGES = ['legal/terms.html', 'legal/privacy.html', 'legal/tokushoho.html'];

export function robotsTxt(env) {
  const site = siteUrlOf(env.VITE_SITE_URL);
  if (allowIndexing(env) && site) return `User-agent: *\nAllow: /\n\nSitemap: ${site}sitemap.xml\n`;
  return 'User-agent: *\nDisallow: /\n';
}

/** VITE_SITE_URL がないときは null（出力しない） */
export function sitemapXml(env, lastmod) {
  const site = siteUrlOf(env.VITE_SITE_URL);
  if (!site) return null;
  const urls = ['', ...LEGAL_PAGES].map((p) => `  <url><loc>${site}${p}</loc><lastmod>${lastmod}</lastmod></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

/** 計測スクリプトのオリジン（https のみ）。未設定・不正なら null */
export function analyticsOrigin(env) {
  try {
    const u = new URL(env.VITE_ANALYTICS_SRC ?? '');
    return u.protocol === 'https:' ? u.origin : null;
  } catch {
    return null;
  }
}

export function csp(env) {
  const a = analyticsOrigin(env);
  const extra = a ? ` ${a}` : '';
  // style-src の 'unsafe-inline' は、用紙サイズを切り替える <style id="page-size"> と、mm 単位の style 属性のために必要
  return [
    "default-src 'self'",
    `script-src 'self'${extra}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' data:",
    `connect-src 'self'${extra}`,
    "base-uri 'self'",
    "form-action 'none'",
    "frame-ancestors 'none'",
  ].join('; ');
}

export function headersFile(env) {
  return [
    '/*',
    '  X-Content-Type-Options: nosniff',
    '  Referrer-Policy: strict-origin-when-cross-origin',
    '  Permissions-Policy: camera=(), microphone=(), geolocation=()',
    '  X-Frame-Options: DENY',
    `  Content-Security-Policy: ${csp(env)}`,
    '',
    '/assets/*',
    '  Cache-Control: public, max-age=31536000, immutable',
    '',
    '/index.html',
    '  Cache-Control: no-cache',
    '',
    '/',
    '  Cache-Control: no-cache',
    '',
    '/sw.js',
    '  Cache-Control: no-cache',
    '',
    '/manifest.webmanifest',
    '  Cache-Control: no-cache',
    '',
  ].join('\n');
}

/** _headers を解釈して、パスに当てはまるヘッダーを返す（serve-dist.mjs と E2E 用） */
export function parseHeaders(text) {
  const rules = [];
  let cur = null;
  for (const line of text.split('\n')) {
    if (!line.trim() || line.trim().startsWith('#')) continue;
    if (!/^\s/.test(line)) {
      cur = { pattern: line.trim(), headers: {} };
      rules.push(cur);
    } else if (cur) {
      const i = line.indexOf(':');
      cur.headers[line.slice(0, i).trim()] = line.slice(i + 1).trim();
    }
  }
  return rules;
}

export function headersFor(rules, path) {
  const out = {};
  for (const r of rules) {
    const p = r.pattern;
    const hit = p.endsWith('*') ? path.startsWith(p.slice(0, -1)) : path === p;
    if (hit) Object.assign(out, r.headers);
  }
  return out;
}
