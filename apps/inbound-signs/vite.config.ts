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
    coverage: {
      provider: 'v8',
      include: ['src/lib/**', 'src/data/**', 'src/router.ts', 'src/i18n/**/*.ts'],
      reporter: ['text-summary', 'text'],
      thresholds: { lines: 90, functions: 90, branches: 85, statements: 90 },
    },
  },
});
