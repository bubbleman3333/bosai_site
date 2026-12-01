// ビルド済みの dist を配信し、サンプルデータを入れた状態で主な画面のスクリーンショットを撮る（docs/ に保存）。
// 使い方: npm run build && npm run screenshots
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { join, resolve } from 'node:path'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')
const PORT = 4175
const out = resolve('docs')
mkdirSync(out, { recursive: true })
const server = spawn(process.execPath, [resolve('scripts/serve-dist.mjs'), '--port', String(PORT)], { stdio: 'ignore' })
await new Promise((r) => setTimeout(r, 800))
const base = `http://127.0.0.1:${PORT}/`

const browser = await chromium.launch()
const report = []
async function session(viewport, scheme) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 2, colorScheme: scheme, locale: 'ja-JP', timezoneId: 'Asia/Tokyo' })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.goto(base)
  await page.evaluate(() => localStorage.clear())
  await page.reload()
  await page.getByRole('button', { name: 'サンプルを入れて試す' }).click()
  await page.waitForSelector('[data-testid=doc-row]')
  return { ctx, page, errors }
}
async function shot(s, name, url, { fullPage = false, click } = {}) {
  await s.page.goto(base + url)
  await s.page.waitForTimeout(400)
  if (click) {
    await s.page.locator(click).first().click()
    await s.page.waitForTimeout(400)
  }
  await s.page.screenshot({ path: join(out, `${name}.png`), fullPage })
  report.push({ name, overflowPx: await s.page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth), errors: s.errors.join(' | ') })
}

const PC = { width: 1280, height: 860 }
const PHONE = { width: 390, height: 844 }
for (const [vp, tag] of [
  [PC, 'desktop'],
  [PHONE, 'mobile'],
]) {
  const light = await session(vp, 'light')
  await shot(light, `${tag}-home`, '#/home')
  await shot(light, `${tag}-editor`, '#/list', { click: '.doc-row__title' })
  await shot(light, `${tag}-list`, '#/list')
  await shot(light, `${tag}-stats`, '#/stats')
  await shot(light, `${tag}-landing-seikyusho`, 'seikyusho/')
  await light.ctx.close()
  const dark = await session(vp, 'dark')
  await shot(dark, `${tag}-dark-home`, '#/home')
  await shot(dark, `${tag}-dark-editor`, '#/list', { click: '.doc-row__title' })
  await dark.ctx.close()
}
await browser.close()
server.kill()
console.table(report)
