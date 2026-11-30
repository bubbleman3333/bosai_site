/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  plugins: [react()],
  test: {
    include: ['src/**/*.test.ts'],
    coverage: {
      provider: 'v8',
      include: ['src/lib/**/*.ts'],
      // ブラウザの API（ダウンロード・FileReader）だけを包む薄い関数は E2E で確認する
      exclude: ['src/lib/**/*.test.ts', 'src/lib/download.ts'],
      reporter: ['text-summary', 'text', 'html'],
      thresholds: { lines: 90, branches: 90, functions: 90, statements: 90 },
    },
  },
})
