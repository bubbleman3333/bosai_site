import { expect, test, type Page } from '@playwright/test'
import { BASE_INVOICE, draftKey, seed } from './helpers'

const billed = (page: Page) => page.locator('.sheet [data-testid="billed-amount"]')

test('明細2行（標準・軽減）で合計4,380円、行の追加・削除、税込切替', async ({ page }) => {
  await seed(page, {}, 'invoice')
  await page.fill('#items\\.0\\.description', '作業')
  await page.fill('#items\\.0\\.quantity', '3')
  await page.fill('#items\\.0\\.unitPrice', '1000')
  await page.getByRole('button', { name: '＋ 明細を追加' }).click()
  await page.fill('#items\\.1\\.description', '菓子')
  await page.fill('#items\\.1\\.quantity', '2')
  await page.fill('#items\\.1\\.unitPrice', '500')
  await page.selectOption('#items\\.1\\.rate', 'reduced')
  await expect(billed(page)).toHaveText('4,380円')
  await expect(page.locator('.sheet')).toContainText('※は軽減税率対象')
  await expect(page.locator('.item')).toHaveCount(2)

  await page.getByRole('button', { name: '＋ 明細を追加' }).click()
  await expect(page.locator('.item')).toHaveCount(3)
  await page.getByRole('button', { name: '明細3行目を削除' }).click()
  await expect(page.locator('.item')).toHaveCount(2)

  await page.selectOption('#priceMode', 'included')
  await expect(billed(page)).toHaveText('4,000円')
})

test('登録番号の4状態', async ({ page }) => {
  await seed(page, {}, 'invoice')
  const field = page.locator('#f-registrationNumber')
  await expect(field.locator('.msg')).toHaveCount(0)
  await page.fill('#registrationNumber', '1234')
  await expect(field.locator('.msg--error')).toContainText('形式が正しくありません')
  await page.fill('#registrationNumber', 't-7000-0120-50002')
  await expect(field.locator('.msg--ok')).toContainText('チェックデジットは正しい')
  await page.fill('#registrationNumber', 'T1234567890123')
  await expect(field.locator('.msg--warning')).toContainText('一致しません')
})

test('テンプレートを切り替えても6つの記載事項が出る', async ({ page }) => {
  await seed(page, { [draftKey('invoice')]: BASE_INVOICE }, 'invoice')
  for (const template of ['standard', 'simple']) {
    await page.selectOption('#template', template)
    const sheet = page.locator('.sheet')
    await expect(sheet).toHaveAttribute('data-template', template)
    await expect(sheet).toContainText('山田デザイン 山田花子') // 1 発行者
    await expect(sheet).toContainText('登録番号: T7000012050002') // 1 登録番号
    await expect(sheet).toContainText('取引年月日: 2026年11月1日 〜 2026年11月30日') // 2
    await expect(sheet).toContainText('打合せ用の茶菓子 ※') // 3 内容と軽減の旨
    await expect(sheet).toContainText('10%対象') // 4 税率ごとの合計と税率
    await expect(sheet).toContainText('8%対象（軽減税率）')
    await expect(sheet).toContainText('108円') // 5 税率ごとの消費税額
    await expect(sheet).toContainText('株式会社サンプル 御中') // 6 宛先
  }
  await expect(page.locator('.issues__title')).toContainText('必須漏れ 0件')
})

test('源泉徴収の差引額', async ({ page }) => {
  await seed(page, { [draftKey('invoice')]: { ...BASE_INVOICE, items: [BASE_INVOICE.items[0]] } }, 'invoice')
  await expect(billed(page)).toHaveText('110,000円')
  await page.selectOption('#withholding', 'on')
  await expect(page.locator('[data-testid="withholding-tax"]')).toHaveText('−10,210円')
  await expect(page.locator('[data-testid="net-payable"]')).toHaveText('99,790円')
  await expect(billed(page)).toHaveText('99,790円')
  await expect(page.getByText('2027年（令和9年）以後に支払われる分の税率は未確認です')).toBeVisible()
})

test('明細をCSVで保存できる', async ({ page }) => {
  await seed(page, { [draftKey('invoice')]: BASE_INVOICE }, 'invoice')
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '明細をCSVで保存' }).click()])
  const text = (await (await dl.createReadStream()).toArray()).map(String).join('')
  expect(text.charCodeAt(0)).toBe(0xfeff)
  expect(text).toContain('ロゴデザイン一式,1,100000,100000,10%')
  expect(text).toContain('税込合計,,,,111458,,10108')
})
