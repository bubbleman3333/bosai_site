/// <reference types="vitest/config" />
import react from '@vitejs/plugin-react'
import { mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { defineConfig, loadEnv, type Plugin } from 'vite'
import { ALL_PAGES, TOP, readSiteEnv, renderPage, robotsTxt, sitemapXml } from './scripts/siteMeta.mjs'

type Env = Record<string, string>

/**
 * ページごとの head（title・canonical・OGP・構造化データ）と静的な説明を差し込み、
 * 用途別ランディングページ（/seikyusho/ など）・robots.txt・sitemap.xml を書き出す。
 */
function sitePages(env: Env): Plugin {
  let isBuild = false
  const { base } = readSiteEnv(env)
  return {
    name: 'freelance-docs-site-pages',
    configResolved(c) {
      isBuild = c.command === 'build'
    },
    transformIndexHtml(html, ctx) {
      const out = html.replace(/%BASE%/g, base)
      if (isBuild) return out
      const rel = ctx.path.replace(/^\//, '').replace(/index\.html$/, '')
      return renderPage(out, ALL_PAGES.find((p) => p.path === rel) ?? TOP, env)
    },
    writeBundle(opts) {
      const dir = opts.dir!
      const template = readFileSync(join(dir, 'index.html'), 'utf8')
      if (!template.includes('<!--HEAD-->')) return
      for (const p of ALL_PAGES) {
        mkdirSync(join(dir, p.path), { recursive: true })
        writeFileSync(join(dir, p.path, 'index.html'), renderPage(template, p, env))
      }
      writeFileSync(join(dir, 'robots.txt'), robotsTxt(env))
      const xml = sitemapXml(env, new Date().toISOString().slice(0, 10))
      if (xml) writeFileSync(join(dir, 'sitemap.xml'), xml)
      else rmSync(join(dir, 'sitemap.xml'), { force: true })
    },
  }
}

export default defineConfig(({ mode }) => {
  const env: Env = { ...loadEnv(mode, process.cwd(), 'VITE_') }
  return {
    base: readSiteEnv(env).base,
    plugins: [react(), sitePages(env)],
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
