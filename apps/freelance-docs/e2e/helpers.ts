import { expect, type Page } from '@playwright/test'
import { emptyBizDoc, type BizDoc } from '../src/lib/bizdoc'
import { makeRecord } from '../src/lib/docs'
import type { DocStatus } from '../src/lib/docKinds'
import { emptyItem } from '../src/lib/invoice'
import type { DocRecord } from '../src/lib/store'

export const ROUTES = [
  'home',
  'list',
  'stats',
  'new/quote',
  'new/order',
  'new/delivery',
  'new/invoice',
  'new/receipt',
  'new/contract',
  'terms',
  'gensen',
  'regnum',
  'transitional',
  'relief',
  'book',
  'settings',
  'about',
  'legal/terms',
  'legal/privacy',
  'legal/tokushoho',
] as const

export const VALID_TERMS = {
  clientName: '株式会社サンプル',
  freelancerName: '山田デザイン',
  commissionDate: '2026-11-01',
  content: 'ロゴデザイン一式',
  deliveryDate: '2026-11-20',
  deliveryDateEnd: '',
  receivedDate: '',
  deliveryPlace: 'メール納品（design@example.com）',
  hasInspection: false,
  inspectionDate: '',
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

export const BASE_INVOICE = {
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
    { description: 'ロゴデザイン一式', quantity: '1', unit: '式', unitPrice: '100000', rate: 'standard' },
    { description: '打合せ用の茶菓子', quantity: '3', unit: '個', unitPrice: '450', rate: 'reduced' },
  ],
  notes: '',
  template: 'standard',
  withholding: 'none',
  showLogo: true,
  showSeal: true,
}

export const SETTINGS_KEY = 'freelance-docs:v1:settings'
export const DOCS_KEY = 'freelance-docs:v1:docs'

/** localStorage を空にし、必要なデータを入れてから開き直す。初回ガイドは出さない（guide: true で出す） */
export async function seed(page: Page, data: Record<string, unknown> = {}, route = 'terms', opts: { guide?: boolean } = {}) {
  await page.goto('./#/about')
  await page.evaluate(
    ({ d, guide }) => {
      localStorage.clear()
      if (!guide) localStorage.setItem('freelance-docs:v1:settings', JSON.stringify({ guideDone: true }))
      for (const [k, v] of Object.entries(d)) localStorage.setItem(k, JSON.stringify(v))
    },
    { d: data, guide: !!opts.guide },
  )
  await page.goto(route ? `./#/${route}` : './')
  await page.reload()
  await expect(pageTitle(page)).toBeVisible()
}

/** 画面の見出し（静的な h1 か、画面の h1・h2） */
export const pageTitle = (page: Page) => page.locator('main h1:visible, main .page-title:visible').first()

/** 請求書などのデータ */
export function bizDoc(kind: BizDoc['kind'], p: Partial<BizDoc> = {}): BizDoc {
  return {
    ...emptyBizDoc(kind),
    issuerName: '山田デザイン 山田花子',
    registrationNumber: 'T7000012050002',
    issuerAddress: '東京都千代田区〇〇1-2-3',
    buyerName: '株式会社サンプル',
    issueDate: '2026-11-30',
    transactionDate: '2026-11-01',
    bankInfo: '〇〇銀行 △△支店 普通 1234567 ヤマダハナコ',
    items: [{ ...emptyItem(), description: 'ロゴデザイン一式', quantity: '1', unit: '式', unitPrice: '100000' }],
    ...p,
  }
}

/** 保存済みの書類 */
export function docRec(kind: DocRecord['kind'], data: unknown, extra: Partial<DocRecord> & { status?: DocStatus } = {}): DocRecord {
  return makeRecord(kind, data as BizDoc, extra)
}

export const draftKey = (k: 'terms' | 'invoice') => `freelance-docs:draft:${k}`
export const storeKey = (k: 'profile' | 'parties' | 'items' | 'history' | 'docs' | 'settings' | 'schema') => `freelance-docs:v1:${k}`

/** コンソールエラーとページ例外を集める */
export function collectErrors(page: Page) {
  const errors: string[] = []
  page.on('pageerror', (e) => errors.push(`pageerror: ${e.message}`))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(`console: ${m.text()}`)
  })
  return errors
}

export const readLs = (page: Page, key: string) => page.evaluate((k) => localStorage.getItem(k), key)

/** ブラウザ内の canvas で印影・ロゴ用の PNG を作る（決まった絵になる） */
export async function makePng(page: Page, kind: 'logo' | 'seal') {
  return page.evaluate((k) => {
    const c = document.createElement('canvas')
    c.width = k === 'logo' ? 160 : 80
    c.height = k === 'logo' ? 48 : 80
    const g = c.getContext('2d')!
    if (k === 'logo') {
      g.fillStyle = '#0F1F3D'
      g.fillRect(0, 0, 160, 48)
      g.fillStyle = '#B8902F'
      g.fillRect(8, 8, 32, 32)
    } else {
      g.strokeStyle = '#c0392b'
      g.lineWidth = 6
      g.beginPath()
      g.arc(40, 40, 34, 0, Math.PI * 2)
      g.stroke()
      g.fillStyle = '#c0392b'
      g.fillRect(30, 24, 20, 32)
    }
    return c.toDataURL('image/png')
  }, kind)
}
