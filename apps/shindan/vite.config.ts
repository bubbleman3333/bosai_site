/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { DEFAULT_SITE_URL } from './src/data/site.ts';
import { buildStaticPages } from './src/lib/staticPages.ts';
import { renderTopHtml } from './src/lib/ogp.ts';
import { normalizeBase } from './src/lib/route.ts';

/**
 * ビルド後、静的 HTML（OGP 付き）を書き出す。
 * 対象は src/quizzes/index.ts に登録された全診断 × 言語（タイプ・図鑑・相性・法務ページ・404・sitemap・robots）。
 */
function staticPages(siteUrl: string, base: string, env: Record<string, string>): Plugin {
  let outDir = 'dist';
  const root = siteUrl + base; // 例: https://example.com/shindan/
  return {
    name: 'shindan-static-pages',
    configResolved(c) {
      outDir = resolve(c.root, c.build.outDir);
    },
    transformIndexHtml: {
      order: 'post',
      handler(html, ctx) {
        // 開発サーバーではトップ用メタだけ入れる（ビルドでは closeBundle で処理）
        return ctx.server ? renderTopHtml(html, root) : html;
      },
    },
    closeBundle() {
      const indexPath = resolve(outDir, 'index.html');
      let template: string;
      try {
        template = readFileSync(indexPath, 'utf8');
      } catch {
        return;
      }
      if (!template.includes('<!--SHINDAN_META-->')) return;
      const { files, warnings } = buildStaticPages(template, root, env);
      for (const [rel, content] of Object.entries(files)) {
        const file = resolve(outDir, rel);
        mkdirSync(resolve(file, '..'), { recursive: true });
        writeFileSync(file, content);
      }
      if (siteUrl === DEFAULT_SITE_URL) {
        warnings.unshift(`VITE_SITE_URL が既定値 (${DEFAULT_SITE_URL}) のままです。OGP の絶対 URL を正しくするには .env に本番 URL を設定してビルドしてください。`);
      }
      for (const w of warnings) console.warn(`\n[shindan] ⚠ ${w}`);
      console.log(`\n[shindan] wrote ${Object.keys(files).length} static files to ${outDir}/`);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const siteUrl = (env.VITE_SITE_URL || DEFAULT_SITE_URL).replace(/\/+$/, '');
  const base = normalizeBase(env.VITE_BASE || '/');
  return {
    base,
    plugins: [preact(), staticPages(siteUrl, base, env)],
    define: {
      'import.meta.env.VITE_SITE_URL': JSON.stringify(siteUrl),
    },
    build: {
      // フォントは CSS に埋め込まず別ファイルにする（unicode-range で必要な分だけ読まれる）
      assetsInlineLimit: (file: string) => (/\.woff2?$/.test(file) ? false : undefined),
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./tests/setup.ts'],
      include: ['tests/**/*.test.{ts,tsx}'],
    },
  };
});
