// dist を vite preview で配信し、Lighthouse（モバイル設定）で4指標を測る。
// 目標: Performance 90 / Accessibility 95 / Best Practices 90 / SEO 90 以上。下回れば終了コード 1。
// 結果: reports/lighthouse.html と reports/lighthouse.json
// 使い方: npm run lighthouse（build を含む）。Chrome は CHROME_PATH（既定 /opt/pw-browsers/chromium）
import { spawn } from 'node:child_process'
import { mkdirSync, writeFileSync } from 'node:fs'
import { resolve } from 'node:path'
import * as chromeLauncher from 'chrome-launcher'
import lighthouse from 'lighthouse'

const TARGETS = { performance: 90, accessibility: 95, 'best-practices': 90, seo: 90 }
const PORT = 4174
const route = process.argv[2] ?? ''
const url = `http://127.0.0.1:${PORT}/${route ? `#/${route}` : ''}`

// npx を挟むと子プロセスが残るので、vite を直接起動し、終了時にプロセスグループごと止める
const server = spawn(process.execPath, [resolve('node_modules/vite/bin/vite.js'), 'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort', '--bypass-lock'], {
  stdio: 'ignore',
  detached: true,
})
const stop = () => {
  try {
    process.kill(-server.pid, 'SIGTERM')
  } catch {
    /* すでに止まっている */
  }
}
process.on('exit', stop)

async function waitForServer() {
  for (let i = 0; i < 50; i++) {
    try {
      const r = await fetch(`http://127.0.0.1:${PORT}/`)
      if (r.ok) return
    } catch {
      /* まだ起動していない */
    }
    await new Promise((r) => setTimeout(r, 200))
  }
  throw new Error('vite preview が起動しませんでした')
}

await waitForServer()
const chrome = await chromeLauncher.launch({
  chromePath: process.env.CHROME_PATH || '/opt/pw-browsers/chromium',
  chromeFlags: ['--headless=new', '--no-sandbox', '--disable-gpu'],
})
let code = 0
try {
  const result = await lighthouse(url, { port: chrome.port, output: ['html', 'json'], logLevel: 'error' })
  const out = resolve('reports')
  mkdirSync(out, { recursive: true })
  const [html, json] = result.report
  writeFileSync(resolve(out, 'lighthouse.html'), html)
  writeFileSync(resolve(out, 'lighthouse.json'), json)
  const rows = Object.entries(TARGETS).map(([k, target]) => {
    const score = Math.round((result.lhr.categories[k]?.score ?? 0) * 100)
    if (score < target) code = 1
    return { category: k, score, target, ok: score >= target ? 'OK' : 'NG' }
  })
  console.table(rows)
  // SEO の noindex は既定設定（公開前は検索に載せない）による減点なので、内容を表示しておく
  const failed = Object.values(result.lhr.audits).filter((a) => a.score !== null && a.score < 1 && a.scoreDisplayMode === 'binary').map((a) => a.id)
  if (failed.length) console.log('満点でない監査:', failed.join(', '))
} finally {
  await chrome.kill()
  stop()
}
process.exit(code)
