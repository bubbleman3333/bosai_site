/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { ALL_PAGES, DEFAULT_SITE_URL, TOP, defaultAppsRoot, normalizeBase, normalizeSiteUrl, renderPage, robotsTxt, sitemapXml, type SiteOpts } from './src/site.ts';
import { TOOLS, toolDir } from './src/data/tools.ts';

/** デスクトップアプリの版を apps/<id>/package.json から読む（読めなければ tools.ts の値） */
function readVersions(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const t of TOOLS.filter((x) => x.desktop)) {
    const f = resolve(import.meta.dirname, '..', toolDir(t), 'package.json');
    try {
      if (existsSync(f)) out[t.id] = JSON.parse(readFileSync(f, 'utf8')).version;
    } catch {
      /* 既定値を使う */
    }
  }
  return out;
}

/**
 * 各ページの HTML を、ビルドした index.html をテンプレートにして書き出す（トップ・カテゴリ別・規約）。
 * あわせて sitemap.xml・robots.txt も書き出す。開発サーバーでは URL に合うページをその場で埋める。
 */
function sitePlugin(o: SiteOpts, siteUrlGiven: boolean): Plugin {
  let isBuild = false;
  return {
    name: 'dougubako-site',
    configResolved(c) {
      isBuild = c.command === 'build';
    },
    transformIndexHtml(html, ctx) {
      if (isBuild) return html;
      const url = (ctx.originalUrl ?? ctx.path).split('?')[0];
      const rel = url.startsWith(o.base) ? url.slice(o.base.length).replace(/index\.html$/, '') : '';
      return renderPage(html, ALL_PAGES.find((p) => p.path === rel) ?? TOP, o);
    },
    writeBundle(opts) {
      const dir = opts.dir!;
      const template = readFileSync(join(dir, 'index.html'), 'utf8');
      if (!template.includes('<!--BODY-->')) return;
      for (const p of ALL_PAGES) {
        mkdirSync(join(dir, p.path), { recursive: true });
        writeFileSync(join(dir, p.path, 'index.html'), renderPage(template, p, o));
      }
      writeFileSync(join(dir, 'sitemap.xml'), sitemapXml(o, new Date().toISOString().slice(0, 10)));
      writeFileSync(join(dir, 'robots.txt'), robotsTxt(o));
    },
    closeBundle() {
      if (!isBuild) return;
      if (!siteUrlGiven) console.log(`\n[dougubako] VITE_SITE_URL 未設定のため既定の ${DEFAULT_SITE_URL} を使いました`);
      if (!o.email) console.warn('\n[dougubako] ⚠ VITE_CONTACT_EMAIL が未設定です。お問い合わせが「準備中／【連絡先】」になります');
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), 'VITE_') };
  const siteUrl = normalizeSiteUrl(env.VITE_SITE_URL);
  // base は VITE_BASE、無ければ公開 URL のパス（例: /bosai_site/tools/）
  const base = normalizeBase(env.VITE_BASE || new URL(siteUrl).pathname);
  const appsRoot = normalizeBase(env.VITE_APPS_ROOT || defaultAppsRoot(siteUrl));
  const opts: SiteOpts = {
    siteUrl,
    base,
    appsRoot,
    noindex: env.VITE_NOINDEX === 'true',
    email: env.VITE_CONTACT_EMAIL ?? '',
    year: new Date().getFullYear(),
    versions: readVersions(),
  };
  return {
    base,
    plugins: [preact(), sitePlugin(opts, Boolean(env.VITE_SITE_URL?.trim()))],
    test: { include: ['tests/**/*.test.ts'] },
  };
});
