import { defineConfig, loadEnv, type Plugin } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';
import { headTags } from './scripts/lib/meta.mjs';
import { APP_DESCRIPTION, APP_SHORT_NAME, APP_TITLE } from './src/config';
import { SEO_DESCRIPTION, SEO_TITLE, aboutHtml, jsonLd } from './src/seo';
import { siteUrlOf } from './scripts/lib/meta.mjs';

// 単一エントリ（index.html）。作成画面と閲覧ページは location.hash で切り替える。
// base を相対パスにして、静的ホスティングのどのパスに置いても動くようにする。

/** index.html の <!--app-meta--> に、環境変数に応じたメタタグを差し込む（C2） */
function appMeta(env: Record<string, string>): Plugin {
  return {
    name: 'inbound-signs-meta',
    transformIndexHtml(html) {
      const site = siteUrlOf(env.VITE_SITE_URL);
      return html
        .replace('<!--app-meta-->', headTags(env, { title: SEO_TITLE, description: SEO_DESCRIPTION, themeColor: '#C8371F', jsonLd: site ? jsonLd(site) : undefined }))
        .replace('<!--seo-about-->', () => aboutHtml());
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    base: './',
    esbuild: { jsx: 'automatic', jsxImportSource: 'preact' },
    plugins: [
      appMeta(env),
      // PWA（C3）: 店舗は作成画面をホーム画面に置ける。閲覧ページを一度開いた客は、電波の弱い店内でも再表示できる。
      // 開発サーバーでは Service Worker を登録しない（devOptions 既定のまま）。
      VitePWA({
        registerType: 'autoUpdate',
        strategies: 'generateSW',
        injectRegister: 'script',
        filename: 'sw.js',
        manifestFilename: 'manifest.webmanifest',
        includeAssets: ['icon.svg', 'apple-touch-icon.png'],
        manifest: {
          name: APP_TITLE,
          short_name: APP_SHORT_NAME,
          description: APP_DESCRIPTION,
          lang: 'ja',
          start_url: './',
          scope: './',
          display: 'standalone',
          background_color: '#F7F3E8',
          theme_color: '#C8371F',
          icons: [
            { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
            { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
            { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
          ],
        },
        workbox: {
          globPatterns: ['**/*.{js,css,html,svg,png,webmanifest}'],
          globIgnores: ['og.png'],
          navigateFallback: 'index.html',
          navigateFallbackDenylist: [/^\/legal\//],
          cleanupOutdatedCaches: true,
          clientsClaim: true,
          skipWaiting: true,
        },
      }),
    ],
    test: {
      include: ['src/__tests__/**/*.test.ts'],
      environment: 'node',
      passWithNoTests: true,
      coverage: {
        provider: 'v8',
        include: ['src/lib/**', 'src/data/**', 'src/router.ts', 'src/i18n/**/*.ts'],
        reporter: ['text-summary', 'text'],
        thresholds: { lines: 90, functions: 90, branches: 85, statements: 90 },
      },
    },
  };
});
