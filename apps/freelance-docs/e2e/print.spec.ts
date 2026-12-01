import { expect, test, type Page } from '@playwright/test'
import { BASE_INVOICE, VALID_TERMS, draftKey, makePng, seed, storeKey } from './helpers'

test.use({ viewport: { width: 794, height: 1123 } })

const pdfPages = async (page: Page) => {
  const buf = await page.pdf({ format: 'A4', preferCSSPageSize: true })
  return (buf.toString('latin1').match(/\/Type\s*\/Page[^s]/g) ?? []).length
}

async function expectOnlySheet(page: Page) {
  for (const sel of ['.site-header', '.site-footer', 'form.form', '.prereg', '.issues', '.subtabs']) {
    const loc = page.locator(sel)
    if ((await loc.count()) > 0) await expect(loc.first()).toBeHidden()
  }
  await expect(page.locator('.print-sheet')).toBeVisible()
}

const TEN_ITEMS = Array.from({ length: 10 }, (_, i) => ({
  description: i % 3 === 2 ? `資料用の飲料 ${i + 1}` : `デザイン作業 ${i + 1}`,
  quantity: String(i + 1),
  unitPrice: String(12000 + i * 1500),
  rate: i % 3 === 2 ? 'reduced' : 'standard',
}))

test.describe('印刷レイアウト', () => {
  test('明示書（基準データ）', async ({ page }) => {
    await seed(page, { [draftKey('terms')]: { ...VALID_TERMS, hasInspection: true, inspectionDate: '2026-11-27' } })
    await page.emulateMedia({ media: 'print' })
    await expectOnlySheet(page)
    await expect(page).toHaveScreenshot('terms.png', { fullPage: true })
    expect(await pdfPages(page)).toBeLessThanOrEqual(2)
  })

  for (const template of ['standard', 'simple'] as const) {
    test(`請求書・${template}`, async ({ page }) => {
      await seed(page, { [draftKey('invoice')]: { ...BASE_INVOICE, template } }, 'invoice')
      await page.emulateMedia({ media: 'print' })
      await expectOnlySheet(page)
      await expect(page).toHaveScreenshot(`invoice-${template}.png`, { fullPage: true })
      expect(await pdfPages(page)).toBe(1)
    })
  }

  test('請求書・明細10行＋ロゴ＋印影＋源泉徴収', async ({ page }) => {
    await seed(page, {}, 'invoice')
    const logo = await makePng(page, 'logo')
    const seal = await makePng(page, 'seal')
    await seed(
      page,
      {
        [storeKey('profile')]: { name: '山田デザイン 山田花子', registrationNumber: 'T7000012050002', address: '東京都', bankInfo: '〇〇銀行', logo, seal },
        [draftKey('invoice')]: { ...BASE_INVOICE, items: TEN_ITEMS, withholding: 'on' },
      },
      'invoice',
    )
    await expect(page.locator('.sheet__logo')).toBeVisible()
    await expect(page.locator('.sheet__seal')).toBeVisible()
    await page.emulateMedia({ media: 'print' })
    await expectOnlySheet(page)
    await expect(page.locator('[data-testid="net-payable"]')).toBeVisible()
    await expect(page).toHaveScreenshot('invoice-full.png', { fullPage: true })
    expect(await pdfPages(page)).toBe(1)
  })
})
