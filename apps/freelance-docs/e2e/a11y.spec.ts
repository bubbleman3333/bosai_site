import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { BASE_INVOICE, ROUTES, VALID_TERMS, draftKey, seed, storeKey } from './helpers'

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

async function check(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(TAGS).analyze()
  const summary = r.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length}) ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)
  expect(summary).toEqual([])
}

test.describe('axe（WCAG 2.1 A・AA）', () => {
  for (const r of ROUTES) {
    test(`空の状態 #/${r}`, async ({ page }) => {
      await seed(page, {}, r)
      await check(page)
    })
  }

  test('入力済みの明示書・請求書・台帳・履歴', async ({ page }) => {
    await seed(page, {
      [draftKey('terms')]: VALID_TERMS,
      [draftKey('invoice')]: { ...BASE_INVOICE, withholding: 'on', template: 'simple' },
      [storeKey('parties')]: [{ id: 'p', name: '株式会社サンプル', address: '東京', memo: 'メモ' }],
      [storeKey('items')]: [{ id: 'i', description: 'ロゴ', unitPrice: '1000', rate: 'standard' }],
      [storeKey('history')]: [
        { id: 'h', kind: 'invoice', counterpart: '株式会社サンプル', docDate: '2026-11-30', total: 1000, sentVia: 'email', sentAt: '2026-11-30', memo: 'm', snapshot: {}, createdAt: '2026-11-30T00:00:00.000Z' },
      ],
    })
    for (const r of ['terms', 'invoice', 'book', 'history']) {
      await page.goto(`/#/${r}`)
      await expect(page.locator('main h1')).toBeVisible()
      await check(page)
    }
  })

  test('エラー表示中', async ({ page }) => {
    await seed(page, { [draftKey('terms')]: { ...VALID_TERMS, clientName: '', paymentMethod: 'note', receivedDate: '2026-11-01', paymentDueDate: '2027-02-01' } })
    await expect(page.locator('.issue--error').first()).toBeVisible()
    await check(page)
    await page.goto('/#/invoice')
    await page.fill('#registrationNumber', '1234')
    await check(page)
    await page.goto('/#/transitional')
    await page.getByRole('tab', { name: '年間でまとめて計算' }).click()
    await page.fill('#yr-date-0', '2026-01-01')
    await page.fill('#yr-amount-0', '1000')
    await check(page)
    await page.goto('/#/relief')
    await page.fill('#rl-base', '20000000')
    await check(page)
  })
})
