// ビルド済みの dist を配信し、Playwright でスマホ幅・PC幅・印刷プレビューのスクリーンショットと PDF を撮る。
// 使い方: npm run build && npm run screenshots   （出力: screenshots/）
import { createReadStream, existsSync, mkdirSync, statSync } from 'node:fs'
import { createServer } from 'node:http'
import { createRequire } from 'node:module'
import { extname, join, resolve } from 'node:path'

const require = createRequire(import.meta.url)
const { chromium } = require('playwright')

const root = resolve('dist')
const out = resolve('screenshots')
if (!existsSync(root)) throw new Error('dist がありません。先に npm run build を実行してください')
mkdirSync(out, { recursive: true })

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.svg': 'image/svg+xml' }
const server = createServer((req, res) => {
  const path = decodeURIComponent(new URL(req.url, 'http://x').pathname)
  let file = join(root, path === '/' ? 'index.html' : path)
  if (!file.startsWith(root) || !existsSync(file) || statSync(file).isDirectory()) file = join(root, 'index.html')
  res.writeHead(200, { 'content-type': TYPES[extname(file)] ?? 'application/octet-stream' })
  createReadStream(file).pipe(res)
}).listen(0)
const base = `http://127.0.0.1:${server.address().port}/`

const TERMS = {
  clientName: '株式会社サンプル',
  freelancerName: '山田デザイン',
  commissionDate: '2026-11-01',
  content: 'ロゴデザイン一式（案3点、修正2回まで）\n著作権は納品時に発注者へ譲渡する',
  deliveryDate: '2026-11-20',
  deliveryDateEnd: '',
  receivedDate: '',
  deliveryPlace: 'メール納品（design@example.com）',
  hasInspection: true,
  inspectionDate: '2026-11-27',
  rewardAmount: '100,000',
  rewardFormula: '',
  rewardTaxIncluded: 'excluded',
  expenses: '',
  paymentDueDate: '2026-12-25',
  paymentMethod: 'transfer',
  paymentMethodDetail: '',
  isResubcontract: false,
  originalClientName: '',
  originalPaymentDueDate: '',
  unfixed: [],
  unfixedReason: '',
  unfixedPlannedDate: '',
  notes: '',
}
const INVOICE = {
  issuerName: '山田デザイン 山田花子',
  registrationNumber: 'T7000012050002',
  issuerAddress: '東京都千代田区〇〇1-2-3',
  buyerName: '株式会社サンプル',
  invoiceNumber: '2026-0042',
  issueDate: '2026-11-30',
  transactionDate: '2026-11-01',
  transactionDateEnd: '2026-11-30',
  paymentDueDate: '2026-12-25',
  bankInfo: '〇〇銀行 △△支店 普通 1234567 ヤマダハナコ',
  priceMode: 'excluded',
  rounding: 'floor',
  items: [
    { description: 'ロゴデザイン一式', quantity: '1', unitPrice: '100,000', rate: 'standard' },
    { description: '打合せ用の茶菓子', quantity: '3', unitPrice: '450', rate: 'reduced' },
  ],
  notes: '',
}

const browser = await chromium.launch()
const report = []
async function shoot(name, route, viewport, { seed = true, print = false, fullPage = true, pdf = false } = {}) {
  const ctx = await browser.newContext({ viewport, deviceScaleFactor: 1 })
  const page = await ctx.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(String(e)))
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()))
  await page.goto(base)
  await page.evaluate(
    ([seed, t, i]) => {
      localStorage.clear()
      if (seed) {
        localStorage.setItem('freelance-docs:draft:terms', JSON.stringify(t))
        localStorage.setItem('freelance-docs:draft:invoice', JSON.stringify(i))
      }
    },
    [seed, TERMS, INVOICE],
  )
  await page.goto(`${base}#/${route}`)
  await page.reload()
  await page.waitForSelector('main h1')
  if (print) await page.emulateMedia({ media: 'print' })
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
  await page.screenshot({ path: join(out, `${name}.png`), fullPage })
  if (pdf) await page.pdf({ path: join(out, `${name}.pdf`), format: 'A4', preferCSSPageSize: true })
  const pages = pdf ? null : undefined
  report.push({ name, overflowPx: overflow, errors, pages })
  await ctx.close()
}

const PHONE = { width: 360, height: 780 }
const PC = { width: 1280, height: 900 }
for (const r of ['terms', 'invoice', 'regnum', 'transitional', 'relief', 'book', 'history', 'about', 'legal/privacy']) {
  await shoot(`phone-${r.replace('/', '-')}`, r, PHONE)
  await shoot(`pc-${r.replace('/', '-')}`, r, PC, { fullPage: r !== 'terms' && r !== 'invoice' })
}
await shoot('pc-terms-empty', 'terms', PC, { seed: false, fullPage: false })
await shoot('print-terms', 'terms', { width: 794, height: 1123 }, { print: true, pdf: true })
await shoot('print-invoice', 'invoice', { width: 794, height: 1123 }, { print: true, pdf: true })

await browser.close()
server.close()
console.table(report.map((r) => ({ name: r.name, overflowPx: r.overflowPx, errors: r.errors.join(' | ') })))
