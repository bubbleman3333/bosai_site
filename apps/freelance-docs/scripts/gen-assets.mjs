// アイコンと OGP 画像を Playwright で描画して public/ に PNG で書き出す（生成物はコミットする）。
// 使い方: node scripts/gen-assets.mjs
import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { resolve } from 'node:path'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const svg = readFileSync(resolve('public/favicon.svg'), 'utf8')

const iconHtml = (size, pad) => `<!doctype html><html><body style="margin:0;background:#0F1F3D;width:${size}px;height:${size}px;display:grid;place-items:center">
<div style="width:${size - pad * 2}px;height:${size - pad * 2}px">${svg.replace('<svg ', '<svg width="100%" height="100%" ')}</div></body></html>`

const ogpHtml = `<!doctype html><html lang="ja"><head><meta charset="utf-8"><style>
body{margin:0;width:1200px;height:630px;background:#0F1F3D;color:#fff;font-family:"Noto Sans CJK JP","Noto Sans JP","Hiragino Sans",sans-serif;display:flex;align-items:center}
.wrap{padding:0 80px;display:flex;gap:56px;align-items:center}
.icon{width:220px;height:220px;flex:none}
h1{font-size:54px;white-space:nowrap;margin:0 0 20px;letter-spacing:.02em;border-bottom:6px solid #B8902F;padding-bottom:16px}
p{font-size:30px;margin:0;color:#CDD7EA;line-height:1.6}
.tag{display:inline-block;margin-top:24px;font-size:24px;color:#0F1F3D;background:#9FD8D1;border-radius:999px;padding:4px 18px}
</style></head><body><div class="wrap"><div class="icon">${svg.replace('<svg ', '<svg width="100%" height="100%" ')}</div>
<div><h1>フリーランス取引書類キット</h1><p>取引条件明示書・適格請求書の作成と漏れチェック<br>登録番号・経過措置・2割/3割特例の計算</p><span class="tag">入力内容は端末の外に送りません</span></div></div></body></html>`

const browser = await chromium.launch()
const page = await browser.newPage({ deviceScaleFactor: 1 })
for (const [name, size, pad] of [
  ['icon-192.png', 192, 0],
  ['icon-512.png', 512, 0],
  ['apple-touch-icon.png', 180, 12],
]) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(iconHtml(size, pad))
  await page.screenshot({ path: resolve('public', name) })
}
await page.setViewportSize({ width: 1200, height: 630 })
await page.setContent(ogpHtml)
await page.screenshot({ path: resolve('public/ogp.png') })
await browser.close()
console.log('public/ に icon-192.png icon-512.png apple-touch-icon.png ogp.png を書き出しました')
