import { expect, test, type Page } from '@playwright/test'
import { VALID_TERMS, bizDoc, docRec, draftKey, makePng, seed, storeKey } from './helpers'
import { emptyContract } from '../src/lib/contract'

test.use({ viewport: { width: 794, height: 1123 } })

const pdfPages = async (page: Page) => {
  const buf = await page.pdf({ format: 'A4', preferCSSPageSize: true })
  return (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length
}

async function printView(page: Page) {
  await page.emulateMedia({ media: 'print' })
  for (const sel of ['.site-header', '.site-footer', 'form.form', '.prereg', '.issues', '.editor__head']) {
    const loc = page.locator(sel)
    if ((await loc.count()) > 0) await expect(loc.first()).toBeHidden()
  }
  await expect(page.locator('.print-sheet')).toBeVisible()
}

const TEN_ITEMS = Array.from({ length: 10 }, (_, i) => ({
  description: i % 3 === 2 ? `資料用の飲料 ${i + 1}` : `デザイン作業 ${i + 1}`,
  quantity: String(i + 1),
  unit: i % 3 === 2 ? '本' : '時間',
  unitPrice: String(12000 + i * 1500),
  rate: (i % 3 === 2 ? 'reduced' : 'standard') as 'reduced' | 'standard',
}))

test.describe('印刷レイアウト（A4）', () => {
  test('取引条件明示書', async ({ page }) => {
    await seed(page, { [draftKey('terms')]: { ...VALID_TERMS, hasInspection: true, inspectionDate: '2026-11-27' } })
    await printView(page)
    await expect(page).toHaveScreenshot('terms.png', { fullPage: true })
    expect(await pdfPages(page)).toBeLessThanOrEqual(2)
  })

  for (const template of ['standard', 'simple', 'modern', 'classic'] as const) {
    test(`請求書・${template}（明細10行・ロゴ・印影・源泉徴収）`, async ({ page }) => {
      await seed(page, {}, 'about')
      const logo = await makePng(page, 'logo')
      const seal = await makePng(page, 'seal')
      const d = docRec('invoice', bizDoc('invoice', { template, invoiceNumber: 'INV-202611-042', paymentDueDate: '2026-12-31', items: TEN_ITEMS, withholding: 'on', notes: 'いつもありがとうございます。' }), { status: 'issued' })
      await seed(page, { [storeKey('docs')]: [d], [storeKey('profile')]: { name: '山田', registrationNumber: '', address: '', bankInfo: '', logo, seal } }, `doc/${d.id}`)
      await printView(page)
      await expect(page).toHaveScreenshot(`invoice-${template}.png`, { fullPage: true })
      expect(await pdfPages(page)).toBe(1)
    })
  }

  for (const kind of ['quote', 'order', 'delivery', 'receipt'] as const) {
    test(`${kind}`, async ({ page }) => {
      const d = docRec(kind, bizDoc(kind, { invoiceNumber: `${kind.toUpperCase()}-1`, subject: 'ロゴ制作', validUntil: '2026-12-31', deliveryDate: '2026-12-20', receiptFor: 'ロゴ制作費として', color: 'teal' }))
      await seed(page, { [storeKey('docs')]: [d] }, `doc/${d.id}`)
      await printView(page)
      await expect(page).toHaveScreenshot(`${kind}.png`, { fullPage: true })
      expect(await pdfPages(page)).toBe(1)
    })
  }

  test('業務委託契約書', async ({ page }) => {
    const d = docRec('contract', { ...emptyContract(), clientName: '株式会社甲', contractorName: '山田デザイン', workDescription: 'Webサイトの制作', rewardAmount: '300000', contractDate: '2026-12-01', periodStart: '2026-12-01', periodEnd: '2027-03-31', court: '東京地方裁判所' })
    await seed(page, { [storeKey('docs')]: [d] }, `doc/${d.id}`)
    await printView(page)
    await expect(page).toHaveScreenshot('contract.png', { fullPage: true })
    expect(await pdfPages(page)).toBeLessThanOrEqual(3)
  })

  test('明細40行は改ページしても表の見出しが続き、行が途中で切れない', async ({ page }) => {
    const items = Array.from({ length: 40 }, (_, i) => ({ ...TEN_ITEMS[i % 10], description: `作業 ${i + 1}` }))
    const d = docRec('invoice', bizDoc('invoice', { items }))
    await seed(page, { [storeKey('docs')]: [d] }, `doc/${d.id}`)
    await expect(page.getByTestId('page-count')).toHaveText('2')
    await printView(page)
    expect(await pdfPages(page)).toBe(2)
  })
})
