/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from 'vite';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { loadArticles } from './src/lib/content.ts';
import { DEFAULT_SITE_URL, buildPages, defaultAppsRoot, normalizeBase, normalizeSiteUrl, renderPage, robotsTxt, rssXml, sitemapXml, type SiteOpts } from './src/site.ts';

const OG_DIR = resolve(import.meta.dirname, 'public/og');
const ogSlugs = () => new Set(existsSync(OG_DIR) ? readdirSync(OG_DIR).filter((f) => f.endsWith('.png')).map((f) => f.slice(0, -4)) : []);

/**
 * content/articles/*.md から全ページを静的に書き出す（index.html をテンプレートにする）。
 * あわせて sitemap.xml・robots.txt・feed.xml・404.html も書き出す。開発サーバーでは URL に合うページをその場で返す。
 */
function guidePlugin(o: SiteOpts, siteUrlGiven: boolean): Plugin {
  let isBuild = false;
  return {
    name: 'guide-site',
    configResolved(c) {
      isBuild = c.command === 'build';
    },
    configureServer(server) {
      server.watcher.add(resolve(import.meta.dirname, 'content'));
      server.watcher.on('change', (f) => {
        if (f.endsWith('.md')) server.ws.send({ type: 'full-reload' });
      });
    },
    transformIndexHtml(html, ctx) {
      if (isBuild) return html;
      const url = decodeURIComponent((ctx.originalUrl ?? ctx.path).split('?')[0]);
      const rel = url.startsWith(o.base) ? url.slice(o.base.length).replace(/index\.html$/, '') : '';
      const pages = buildPages({ ...o, ogSlugs: ogSlugs() }, loadArticles());
      const page = pages.find((p) => p.path === rel) ?? pages.find((p) => p.kind === '404')!;
      return renderPage(html, page, o);
    },
    writeBundle(opts) {
      const dir = opts.dir!;
      const template = readFileSync(join(dir, 'index.html'), 'utf8');
      if (!template.includes('<!--BODY-->')) return;
      const articles = loadArticles();
      const pages = buildPages(o, articles);
      for (const p of pages) {
        if (p.kind === '404') {
          writeFileSync(join(dir, '404.html'), renderPage(template, p, o));
          continue;
        }
        mkdirSync(join(dir, decodeURIComponent(p.path)), { recursive: true });
        writeFileSync(join(dir, decodeURIComponent(p.path), 'index.html'), renderPage(template, p, o));
      }
      writeFileSync(join(dir, 'sitemap.xml'), sitemapXml(o, pages));
      writeFileSync(join(dir, 'robots.txt'), robotsTxt(o));
      writeFileSync(join(dir, 'feed.xml'), rssXml(o, articles));
    },
    closeBundle() {
      if (!isBuild) return;
      if (!siteUrlGiven) console.log(`\n[guide] VITE_SITE_URL 未設定のため既定の ${DEFAULT_SITE_URL} を使いました`);
      if (!o.email) console.warn('\n[guide] ⚠ VITE_CONTACT_EMAIL が未設定です。お問い合わせが「準備中／【連絡先】」になります');
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), 'VITE_') };
  const siteUrl = normalizeSiteUrl(env.VITE_SITE_URL);
  const base = normalizeBase(env.VITE_BASE || new URL(siteUrl).pathname);
  const appsRoot = normalizeBase(env.VITE_APPS_ROOT || defaultAppsRoot(siteUrl));
  const opts: SiteOpts = {
    siteUrl,
    base,
    appsRoot,
    noindex: env.VITE_NOINDEX === 'true',
    email: env.VITE_CONTACT_EMAIL ?? '',
    year: new Date().getFullYear(),
    buildDate: new Date().toISOString().slice(0, 10),
    ogSlugs: ogSlugs(),
  };
  return {
    base,
    plugins: [guidePlugin(opts, Boolean(env.VITE_SITE_URL?.trim()))],
    build: { cssCodeSplit: false, modulePreload: false },
    test: { include: ['tests/**/*.test.ts'] },
  };
});
