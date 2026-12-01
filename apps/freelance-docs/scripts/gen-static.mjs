// build の後に実行し、dist/robots.txt と dist/sitemap.xml を作る。
// VITE_NOINDEX が true（既定）なら全面 Disallow、sitemap は作らない。
import { existsSync, rmSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { loadEnv } from 'vite'
import { robotsTxt, sitemapXml } from './siteMeta.mjs'

const mode = process.env.MODE || 'production'
const env = { ...loadEnv(mode, process.cwd(), 'VITE_'), ...Object.fromEntries(Object.entries(process.env).filter(([k]) => k.startsWith('VITE_'))) }
const dist = resolve('dist')
writeFileSync(resolve(dist, 'robots.txt'), robotsTxt(env))
const today = new Date().toISOString().slice(0, 10)
const xml = sitemapXml(env, today)
const sitemapPath = resolve(dist, 'sitemap.xml')
if (xml) writeFileSync(sitemapPath, xml)
else if (existsSync(sitemapPath)) rmSync(sitemapPath)
console.log(`robots.txt を作成しました${xml ? '。sitemap.xml も作成しました' : '（sitemap.xml は作成していません）'}`)
