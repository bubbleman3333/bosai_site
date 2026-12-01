/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import {
  ALL_PAGES,
  DEFAULT_SITE_URL,
  LEGAL_PAGES,
  LANDINGS,
  TOP,
  contactHtml,
  footerHtml,
  headHtml,
  normalizeBase,
  normalizeSiteUrl,
  renderPage,
  robotsTxt,
  sitemapXml,
} from './src/site.ts';
import { normalizeAppsRoot } from './src/otherTools.ts';

type Opts = { siteUrl: string; base: string; noindex: boolean; email: string; appsRoot: string };

/**
 * HTML の差しこみ（title・canonical・OGP・構造化データ・説明・フッター）と、
 * 用途別ランディングページ（index.html をもとに静的生成）・sitemap.xml・robots.txt の書き出し。
 */
function sitePlugin(o: Opts): Plugin {
  let isBuild = false;
  return {
    name: 'chijimi-site',
    configResolved(c) {
      isBuild = c.command === 'build';
    },
    transformIndexHtml(html, ctx) {
      const rel = ctx.path.replace(/^\//, '').replace(/index\.html$/, '');
      let out = html.replace('<!--FOOTER-->', footerHtml(o.base, o.email, new Date().getFullYear(), o.appsRoot)).replace(/<!--CONTACT-->/g, contactHtml(o.email)).replace(/%LINK_BASE%/g, o.base);
      const legal = LEGAL_PAGES.find((p) => p.path === rel);
      if (legal) return out.replace('<!--HEAD-->', headHtml({ siteUrl: o.siteUrl, path: legal.path, title: legal.title, description: legal.description, noindex: o.noindex }));
      // トップ: ビルド時はプレースホルダーを残し、writeBundle で各ページを書き出す。開発サーバーではここで埋める
      if (!isBuild) {
        const page = ALL_PAGES.find((p) => p.path === rel) ?? TOP;
        out = renderPage(out, page, o);
      }
      return out;
    },
    writeBundle(opts) {
      const dir = opts.dir!;
      const template = readFileSync(join(dir, 'index.html'), 'utf8');
      if (!template.includes('<!--HEAD-->')) return;
      writeFileSync(join(dir, 'index.html'), renderPage(template, TOP, o));
      for (const p of LANDINGS) {
        mkdirSync(join(dir, p.path), { recursive: true });
        writeFileSync(join(dir, p.path, 'index.html'), renderPage(template, p, o));
      }
      const lastmod = new Date().toISOString().slice(0, 10);
      writeFileSync(join(dir, 'sitemap.xml'), sitemapXml(o.siteUrl, lastmod));
      writeFileSync(join(dir, 'robots.txt'), robotsTxt(o.siteUrl, o.noindex));
      // HEIC の読み込みに使う libheif（LGPL-3.0）のライセンス文を同梱する
      mkdirSync(join(dir, 'licenses'), { recursive: true });
      copyFileSync(resolve(import.meta.dirname, 'node_modules/libheif-js/LICENSE'), join(dir, 'licenses/libheif-js-LICENSE.txt'));
    },
    closeBundle() {
      if (!isBuild) return;
      if (o.siteUrl === DEFAULT_SITE_URL) console.log(`\n[chijimi] VITE_SITE_URL 未設定のため既定の ${DEFAULT_SITE_URL} を使いました`);
      if (!o.email) console.warn('\n[chijimi] ⚠ VITE_CONTACT_EMAIL が未設定です。お問い合わせ・規約の連絡先が「準備中／【連絡先】」になります');
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), 'VITE_') };
  const siteUrl = normalizeSiteUrl(env.VITE_SITE_URL);
  // base は VITE_BASE、無ければ公開 URL のパス（例: /bosai_site/chijimi/）。ランディングページを別階層に置くため絶対パスにする
  const base = normalizeBase(env.VITE_BASE || new URL(siteUrl).pathname);
  const opts: Opts = { siteUrl, base, noindex: env.VITE_NOINDEX === 'true', email: env.VITE_CONTACT_EMAIL ?? '', appsRoot: normalizeAppsRoot(env.VITE_APPS_ROOT) };
  return {
    base,
    plugins: [preact(), sitePlugin(opts)],
    worker: { format: 'es' },
    build: {
      // HEIC 用の libheif（約 2MB）は HEIC を読み込むときだけ別ファイルで読む
      chunkSizeWarningLimit: 2500,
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
