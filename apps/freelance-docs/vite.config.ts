/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { headTags } from './scripts/siteMeta.mjs'

/** 環境変数に応じて OGP・canonical・robots などのメタタグを差し込む */
function siteMeta(env: Record<string, string>): Plugin {
  return {
    name: 'freelance-docs-site-meta',
    transformIndexHtml() {
      return [
        ...headTags(env).map((t) => ({ tag: t.tag, attrs: t.attrs, injectTo: 'head' as const })),
      ]
    },
  }
}

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), 'VITE_') }
  return {
    base: './',
    plugins: [react(), siteMeta(env)],
    test: {
      include: ['src/**/*.test.ts', 'scripts/**/*.test.ts'],
      coverage: {
        provider: 'v8',
        include: ['src/lib/**/*.ts'],
        // ブラウザの API（ダウンロード）だけを包む薄い関数は E2E で確認する
        exclude: ['src/lib/**/*.test.ts', 'src/lib/download.ts'],
        reporter: ['text-summary', 'text', 'html'],
        thresholds: { lines: 90, branches: 90, functions: 90, statements: 90 },
      },
    },
  }
})
