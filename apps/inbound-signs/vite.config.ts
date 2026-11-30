import { defineConfig } from 'vitest/config';
import { resolve } from 'node:path';

// 作成画面（index.html）と閲覧ページ（view.html）の 2 エントリ構成。
// base を相対パスにしておくと、静的ホスティングのどのパスに置いても動く。
export default defineConfig({
  base: './',
  esbuild: { jsx: 'automatic', jsxImportSource: 'preact' },
  build: {
    rollupOptions: {
      input: {
        main: resolve(__dirname, 'index.html'),
        view: resolve(__dirname, 'view.html'),
      },
    },
  },
  test: {
    include: ['src/__tests__/**/*.test.ts'],
    passWithNoTests: true,
    environment: 'node',
  },
});
