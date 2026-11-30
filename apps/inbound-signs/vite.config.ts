import { defineConfig } from 'vitest/config';

// 単一エントリ（index.html）。作成画面と閲覧ページは location.hash で切り替える。
// base を相対パスにして、静的ホスティングのどのパスに置いても動くようにする。
export default defineConfig({
  base: './',
  esbuild: { jsx: 'automatic', jsxImportSource: 'preact' },
  test: {
    include: ['src/__tests__/**/*.test.ts'],
    environment: 'node',
    passWithNoTests: true,
  },
});
