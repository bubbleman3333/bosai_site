/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { resolve } from 'node:path';
import {
  DEFAULT_SITE_URL,
  PAGES,
  contactHtml,
  footerHtml,
  headHtml,
  normalizeBase,
  normalizeSiteUrl,
  robotsTxt,
  seoBodyHtml,
  sitemapXml,
} from './src/site.ts';
import { normalizeAppsRoot } from './src/otherTools.ts';

type Opts = { siteUrl: string; base: string; noindex: boolean; email: string; appsRoot: string };

/**
 * HTML の差しこみ（title・canonical・OGP・構造化データ・説明セクション・フッター）と、
 * sitemap.xml・robots.txt の書き出し。
 */
function sitePlugin(o: Opts): Plugin {
  return {
    name: 'tatekae-site',
    transformIndexHtml(html, ctx) {
      const rel = ctx.path.replace(/^\//, '').replace(/index\.html$/, '');
      const page = PAGES.find((p) => p.path === rel) ?? PAGES[0];
      const linkBase = o.base === './' ? '/' : o.base;
      return html
        .replace('<!--HEAD-->', headHtml({ siteUrl: o.siteUrl, path: page.path, title: page.title, description: page.description, noindex: o.noindex, withSchema: page.path === '' }))
        .replace('<!--SEO_BODY-->', seoBodyHtml(o.appsRoot))
        .replace('<!--FOOTER-->', footerHtml(linkBase, o.email, new Date().getFullYear(), o.appsRoot))
        .replace(/<!--CONTACT-->/g, contactHtml(o.email))
        .replace(/%LINK_BASE%/g, linkBase);
    },
    generateBundle() {
      const lastmod = new Date().toISOString().slice(0, 10);
      this.emitFile({ type: 'asset', fileName: 'sitemap.xml', source: sitemapXml(o.siteUrl, lastmod) });
      this.emitFile({ type: 'asset', fileName: 'robots.txt', source: robotsTxt(o.siteUrl, o.noindex) });
    },
    closeBundle() {
      if (o.siteUrl === DEFAULT_SITE_URL) console.log(`\n[tatekae] VITE_SITE_URL 未設定のため既定の ${DEFAULT_SITE_URL} を使いました`);
      if (!o.email) console.warn('\n[tatekae] ⚠ VITE_CONTACT_EMAIL が未設定です。お問い合わせ・規約の連絡先が「準備中／【連絡先】」になります');
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), 'VITE_') };
  const siteUrl = normalizeSiteUrl(env.VITE_SITE_URL);
  // base は VITE_BASE、無ければ公開 URL のパス（例: /bosai_site/tatekae/）
  const base = normalizeBase(env.VITE_BASE || new URL(siteUrl).pathname);
  const opts: Opts = { siteUrl, base, noindex: env.VITE_NOINDEX === 'true', email: env.VITE_CONTACT_EMAIL ?? '', appsRoot: normalizeAppsRoot(env.VITE_APPS_ROOT) };
  return {
    base,
    plugins: [preact(), sitePlugin(opts)],
    define: {
      'import.meta.env.VITE_SITE_URL': JSON.stringify(siteUrl),
    },
    build: {
      rollupOptions: {
        input: {
          main: resolve(import.meta.dirname, 'index.html'),
          terms: resolve(import.meta.dirname, 'terms/index.html'),
          privacy: resolve(import.meta.dirname, 'privacy/index.html'),
        },
      },
    },
    test: { include: ['tests/**/*.test.ts'] },
  };
});
