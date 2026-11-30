import { defineConfig, loadEnv, type Plugin } from 'vite';
import { headTags } from './scripts/lib/meta.mjs';
import { APP_DESCRIPTION, APP_TITLE } from './src/config';

// 単一エントリ（index.html）。作成画面と閲覧ページは location.hash で切り替える。
// base を相対パスにして、静的ホスティングのどのパスに置いても動くようにする。

/** index.html の <!--app-meta--> に、環境変数に応じたメタタグを差し込む（C2） */
function appMeta(env: Record<string, string>): Plugin {
  return {
    name: 'inbound-signs-meta',
    transformIndexHtml(html) {
      return html.replace('<!--app-meta-->', headTags(env, { title: APP_TITLE, description: APP_DESCRIPTION, themeColor: '#C8371F' }));
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), 'VITE_');
  return {
    base: './',
    esbuild: { jsx: 'automatic', jsxImportSource: 'preact' },
    plugins: [appMeta(env)],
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
