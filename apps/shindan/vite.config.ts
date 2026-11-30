/// <reference types="vitest/config" />
import { defineConfig, loadEnv, type Plugin } from 'vite';
import preact from '@preact/preset-vite';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { TYPES } from './src/data/types.ts';
import { renderTopHtml, renderTypeHtml } from './src/lib/ogp.ts';
import { normalizeBase } from './src/lib/route.ts';

const DEFAULT_SITE_URL = 'https://example.com';

/** ビルド後、タイプごとの静的 HTML（OGP 付き）を dist/t/<id>/index.html に書き出す */
function typePages(siteUrl: string, base: string): Plugin {
  let outDir = 'dist';
  const root = siteUrl + base; // 例: https://example.com/shindan/
  return {
    name: 'shindan-type-pages',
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
        return; // ライブラリビルド等で index.html が無い場合
      }
      if (!template.includes('<!--SHINDAN_META-->')) return;
      for (const type of TYPES) {
        const dir = resolve(outDir, 't', type.id);
        mkdirSync(dir, { recursive: true });
        writeFileSync(resolve(dir, 'index.html'), renderTypeHtml(template, type, root));
      }
      writeFileSync(indexPath, renderTopHtml(template, root));
      if (siteUrl === DEFAULT_SITE_URL) {
        console.warn(
          `\n[shindan] VITE_SITE_URL が既定値 (${DEFAULT_SITE_URL}) のままです。OGP の絶対 URL を正しくするには .env に本番 URL を設定してビルドしてください。\n`,
        );
      }
      console.log(`[shindan] wrote ${TYPES.length} type pages to ${outDir}/t/`);
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '');
  const siteUrl = (env.VITE_SITE_URL || DEFAULT_SITE_URL).replace(/\/+$/, '');
  const base = normalizeBase(env.VITE_BASE || '/');
  return {
    base,
    plugins: [preact(), typePages(siteUrl, base)],
    build: {
      // フォントは CSS に埋め込まず別ファイルにする（unicode-range で必要な分だけ読まれる）
      assetsInlineLimit: (file: string) => (/\.woff2?$/.test(file) ? false : undefined),
    },
    define: {
      'import.meta.env.VITE_SITE_URL': JSON.stringify(siteUrl),
    },
    test: {
      environment: 'jsdom',
      setupFiles: ['./tests/setup.ts'],
      include: ['tests/**/*.test.{ts,tsx}'],
    },
  };
});
