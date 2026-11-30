import { expect, test } from '@playwright/test'
import { BASE_INVOICE, VALID_TERMS, draftKey, readLs, seed, storeKey } from './helpers'

test('明示書から請求書を作ると内容が引き継がれる', async ({ page }) => {
  await seed(page, {
    [draftKey('terms')]: { ...VALID_TERMS, expenses: '交通費は実費' },
    [storeKey('profile')]: { name: '山田デザイン', registrationNumber: 'T7000012050002', address: '東京都', bankInfo: '〇〇銀行' },
  })
  await page.getByRole('button', { name: 'この内容で請求書を作る' }).click()
  await expect(page).toHaveURL(/#\/invoice$/)
  await expect(page.getByText('明示書から作成しました。金額・税率・登録番号を確認してください。')).toBeVisible()
  await expect(page.getByText('経費は明細に含めていません')).toBeVisible()
  await expect(page.locator('#buyerName')).toHaveValue('株式会社サンプル')
  await expect(page.locator('#issuerName')).toHaveValue('山田デザイン')
  await expect(page.locator('#registrationNumber')).toHaveValue('T7000012050002')
  await expect(page.locator('#transactionDate')).toHaveValue('2026-11-20')
  await expect(page.locator('#paymentDueDate')).toHaveValue('2026-12-25')
  await expect(page.locator('#items\\.0\\.description')).toHaveValue('ロゴデザイン一式')
  await expect(page.locator('#items\\.0\\.unitPrice')).toHaveValue('100000')
  await expect(page.locator('#priceMode')).toHaveValue('excluded')
  await expect(page.locator('.issues__title')).toContainText('必須漏れ 0件')
})

test('上書き確認で「やめる」を選ぶと請求書の下書きは変わらない', async ({ page }) => {
  await seed(page, { [draftKey('terms')]: VALID_TERMS, [draftKey('invoice')]: BASE_INVOICE })
  const before = await readLs(page, draftKey('invoice'))
  page.once('dialog', (d) => {
    expect(d.message()).toContain('上書き')
    d.dismiss()
  })
  await page.getByRole('button', { name: 'この内容で請求書を作る' }).click()
  await expect(page).toHaveURL(/#\/terms$/)
  expect(await readLs(page, draftKey('invoice'))).toBe(before)
})
