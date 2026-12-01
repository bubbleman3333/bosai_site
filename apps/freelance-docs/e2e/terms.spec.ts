import { expect, test } from '@playwright/test'
import { VALID_TERMS, draftKey, readLs, seed } from './helpers'

const badges = (page: import('@playwright/test').Page) => page.locator('.issues__title')

test('空の状態では必須漏れ7件', async ({ page }) => {
  await seed(page)
  await expect(badges(page)).toContainText('必須漏れ 7件')
})

test('基準データを入力すると0件になり、リロード後も残る', async ({ page }) => {
  await seed(page)
  await page.fill('#clientName', VALID_TERMS.clientName)
  await page.fill('#freelancerName', VALID_TERMS.freelancerName)
  await page.fill('#commissionDate', VALID_TERMS.commissionDate)
  await page.fill('#content', VALID_TERMS.content)
  await page.fill('#deliveryDate', VALID_TERMS.deliveryDate)
  await page.fill('#deliveryPlace', VALID_TERMS.deliveryPlace)
  await page.fill('#rewardAmount', VALID_TERMS.rewardAmount)
  await page.fill('#paymentDueDate', VALID_TERMS.paymentDueDate)
  await expect(badges(page)).toContainText('必須漏れ 0件')
  await expect(badges(page)).toContainText('要確認 0件')
  await expect(page.locator('.sheet')).toContainText('株式会社サンプル')
  await expect.poll(() => readLs(page, draftKey('terms'))).toContain('株式会社サンプル')
  await page.reload()
  await expect(page.locator('#clientName')).toHaveValue('株式会社サンプル')
  page.once('dialog', (d) => d.accept())
  await page.getByRole('button', { name: '下書きを消す' }).click()
  await expect(page.locator('#clientName')).toHaveValue('')
  await expect(badges(page)).toContainText('必須漏れ 7件')
})

test('支払期日が61日目なら警告', async ({ page }) => {
  await seed(page, { [draftKey('terms')]: { ...VALID_TERMS, receivedDate: '2026-11-01', paymentDueDate: '2026-12-30' } })
  await expect(badges(page)).toContainText('要確認 0件')
  await page.fill('#paymentDueDate', '2026-12-31')
  await expect(badges(page)).toContainText('要確認 1件')
  await expect(page.locator('.issues')).toContainText('60日')
})

test('再委託特例・未定・検査の分岐', async ({ page }) => {
  await seed(page, { [draftKey('terms')]: VALID_TERMS })
  await expect(badges(page)).toContainText('必須漏れ 0件')

  await page.getByLabel('再委託の30日特例を使う').check()
  await expect(page.locator('#originalClientName')).toBeVisible()
  await expect(badges(page)).toContainText('必須漏れ 2件')
  await page.fill('#originalClientName', '株式会社元請')
  await page.fill('#originalPaymentDueDate', '2026-12-10')
  await page.fill('#paymentDueDate', '2027-01-09')
  await expect(page.locator('.issues')).toContainText('30日')
  await page.fill('#paymentDueDate', '2027-01-08')
  await expect(badges(page)).toContainText('要確認 0件')
  await page.getByLabel('再委託の30日特例を使う').uncheck()
  await page.fill('#paymentDueDate', '2026-12-25')

  await page.getByLabel('検査をする').check()
  await expect(badges(page)).toContainText('必須漏れ 1件')
  await page.fill('#inspectionDate', '2026-11-27')
  await expect(badges(page)).toContainText('必須漏れ 0件')

  await page.fill('#content', '')
  await expect(badges(page)).toContainText('必須漏れ 1件')
  await page.locator('#f-content').getByLabel('未定').check()
  await expect(page.locator('#unfixedReason')).toBeVisible()
  await expect(badges(page)).toContainText('必須漏れ 2件')
  await page.fill('#unfixedReason', '先方の仕様が未確定のため')
  await page.fill('#unfixedPlannedDate', '2026-11-10')
  await expect(badges(page)).toContainText('必須漏れ 0件')
  await expect(page.locator('.sheet')).toContainText('未定（理由: 先方の仕様が未確定のため')
})

test('現金以外の支払方法は必要事項が必須', async ({ page }) => {
  await seed(page, { [draftKey('terms')]: VALID_TERMS })
  await page.selectOption('#paymentMethod', 'note')
  await expect(page.locator('#paymentMethodDetail')).toBeVisible()
  await expect(page.locator('.issues')).toContainText('満期')
})
