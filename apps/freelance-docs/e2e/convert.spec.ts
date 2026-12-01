import { expect, test } from '@playwright/test'
import { DOCS_KEY, bizDoc, docRec, pageTitle, readLs, seed, storeKey } from './helpers'

test('見積書 → 請求書 → 領収書（1クリックで中身を引き継ぐ）', async ({ page }) => {
  const q = docRec('quote', bizDoc('quote', { subject: 'ロゴ制作', invoiceNumber: 'Q-202611-001', paymentTerms: 'end-1-end', items: [
    { description: 'ロゴデザイン', quantity: '1', unit: '式', unitPrice: '80000', rate: 'standard' },
    { description: '名刺デザイン', quantity: '2', unit: '点', unitPrice: '10000', rate: 'standard' },
  ] }), { status: 'issued' })
  await seed(page, { [storeKey('docs')]: [q] }, `doc/${q.id}`)
  await expect(pageTitle(page)).toContainText('見積書')
  await page.getByRole('button', { name: '請求書を作る →' }).click()
  await expect(pageTitle(page)).toContainText('請求書')
  await expect(page).not.toHaveURL(new RegExp(q.id))
  await expect(page.locator('#buyerName')).toHaveValue('株式会社サンプル')
  await expect(page.locator('#subject')).toHaveValue('ロゴ制作')
  await expect(page.locator('#items\\.1\\.description')).toHaveValue('名刺デザイン')
  await expect(page.locator('#invoiceNumber')).toHaveValue(/^INV-\d{6}-001$/)
  await expect(page.locator('#paymentTerms')).toHaveValue('end-1-end')
  await expect(page.locator('#paymentDueDate')).not.toHaveValue('')
  await expect(page.locator('.print-sheet').getByTestId('billed-amount')).toHaveText('110,000円')
  // 関連する書類のリンクと、見積書の状態（受注）
  const related = page.getByRole('navigation', { name: '関連する書類' })
  await expect(related.getByRole('link')).toHaveCount(2)
  const docs = JSON.parse((await readLs(page, DOCS_KEY))!) as { kind: string; status: string }[]
  expect(docs.find((d) => d.kind === 'quote')?.status).toBe('accepted')

  await page.selectOption('#doc-status', 'paid')
  await page.getByRole('button', { name: '領収書を作る →' }).click()
  await expect(pageTitle(page)).toContainText('領収書')
  await expect(page.locator('#receiptFor')).toHaveValue('ロゴ制作として')
  await expect(page.locator('.print-sheet')).toContainText('上記正に領収いたしました')
  await expect(page.locator('.print-sheet').getByLabel('収入印紙の貼付欄')).toBeVisible()
  await expect(page.getByRole('navigation', { name: '関連する書類' }).getByRole('link')).toHaveCount(3)
})

test('一覧の「請求書にする」と「複製」', async ({ page }) => {
  const q = docRec('quote', bizDoc('quote', { invoiceNumber: 'Q-1' }), { status: 'issued' })
  await seed(page, { [storeKey('docs')]: [q] }, 'list')
  await page.getByRole('button', { name: '請求書にする' }).click()
  await expect(pageTitle(page)).toContainText('請求書')
  await page.goto('./#/list')
  await expect(page.getByTestId('doc-row')).toHaveCount(2)
  await expect(page.getByTestId('doc-row').filter({ hasText: '見積書' })).toContainText('受注')
  await page.getByTestId('doc-row').filter({ hasText: '見積書' }).getByRole('button', { name: /複製/ }).click()
  await expect(pageTitle(page)).toContainText('見積書')
  await expect(page.locator('#invoiceNumber')).toHaveValue(/^Q-\d{6}-001$/)
  await page.goto('./#/list')
  await expect(page.getByTestId('doc-row')).toHaveCount(3)
})

test('取引条件明示書から請求書を作る', async ({ page }) => {
  const { VALID_TERMS, draftKey } = await import('./helpers')
  await seed(page, {
    [draftKey('terms')]: { ...VALID_TERMS, expenses: '交通費は実費' },
    [storeKey('profile')]: { name: '山田デザイン', registrationNumber: 'T7000012050002', address: '東京都', bankInfo: '〇〇銀行' },
  })
  await page.getByRole('button', { name: 'この内容で請求書を作る' }).click()
  await expect(page).toHaveURL(/#\/doc\//)
  await expect(page.locator('#buyerName')).toHaveValue('株式会社サンプル')
  await expect(page.locator('#issuerName')).toHaveValue('山田デザイン')
  await expect(page.locator('#transactionDate')).toHaveValue('2026-11-20')
  await expect(page.locator('#paymentDueDate')).toHaveValue('2026-12-25')
  await expect(page.locator('#items\\.0\\.unitPrice')).toHaveValue('100000')
  await expect(page.locator('.issues__title')).toContainText('必須漏れ 0件')
})
