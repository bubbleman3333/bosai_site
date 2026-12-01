import { defineConfig, loadEnv, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { normalizeAppsRoot } from './src/otherTools.ts';
import { ALL_PAGES, DEFAULT_SITE_URL, LEGAL_PAGES, TOP, contactHtml, footerHtml, headHtml, normalizeBase, normalizeSiteUrl, renderPage, robotsTxt, sitemapXml } from './src/site.ts';

type Opts = { siteUrl: string; base: string; noindex: boolean; email: string; appsRoot: string };

/**
 * HTML の差しこみ（title・canonical・OGP・構造化データ・説明・フッター）と、
 * 用途別ランディング（index.html をもとに静的生成）・sitemap.xml・robots.txt の書き出し。
 */
function sitePlugin(o: Opts): Plugin {
  let isBuild = false;
  return {
    name: 'tedori-site',
    configResolved(c) {
      isBuild = c.command === 'build';
    },
    transformIndexHtml(html, ctx) {
      const rel = ctx.path.replace(/^\//, '').replace(/index\.html$/, '');
      let out = html
        .replace('<!--FOOTER-->', footerHtml(o.base, o.email, new Date().getFullYear(), o.appsRoot))
        .replace(/<!--CONTACT-->/g, contactHtml(o.email))
        .replace(/%LINK_BASE%/g, o.base);
      const legal = LEGAL_PAGES.find((p) => p.path === rel);
      if (legal) return out.replace('<!--HEAD-->', headHtml({ siteUrl: o.siteUrl, path: legal.path, title: legal.title, description: legal.description, noindex: o.noindex }));
      // ビルド時はプレースホルダーを残し、writeBundle で各ページを書き出す。開発サーバーではここで埋める
      if (!isBuild) out = renderPage(out, ALL_PAGES.find((p) => p.path === rel) ?? TOP, o);
      return out;
    },
    writeBundle(opts) {
      const dir = opts.dir!;
      // 拡張のプライバシーポリシー（/tedori/privacy.html）と URL がぶつからないように、dist には置かない
      if (existsSync(join(dir, 'privacy.html'))) rmSync(join(dir, 'privacy.html'));
      const template = readFileSync(join(dir, 'index.html'), 'utf8');
      if (!template.includes('<!--HEAD-->')) return;
      for (const p of ALL_PAGES) {
        mkdirSync(join(dir, p.path), { recursive: true });
        writeFileSync(join(dir, p.path, 'index.html'), renderPage(template, p, o));
      }
      const lastmod = new Date().toISOString().slice(0, 10);
      writeFileSync(join(dir, 'sitemap.xml'), sitemapXml(o.siteUrl, lastmod));
      writeFileSync(join(dir, 'robots.txt'), robotsTxt(o.siteUrl, o.noindex));
    },
    closeBundle() {
      if (!isBuild) return;
      if (o.siteUrl === DEFAULT_SITE_URL) console.log(`\n[tedori-web] VITE_SITE_URL 未設定のため既定の ${DEFAULT_SITE_URL} を使いました`);
      if (!o.email) console.warn('\n[tedori-web] ⚠ VITE_CONTACT_EMAIL が未設定です。お問い合わせ・規約の連絡先が「準備中／【連絡先】」になります');
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), 'VITE_') };
  const siteUrl = normalizeSiteUrl(env.VITE_SITE_URL);
  // base は VITE_BASE、無ければ公開 URL のパス（例: /bosai_site/hiroba/）。ランディングが別階層にあるので絶対パス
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
  };
});
