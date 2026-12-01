import AxeBuilder from '@axe-core/playwright'
import { expect, test, type Page } from '@playwright/test'
import { ALL_PAGES } from '../scripts/siteMeta.mjs'
import { ROUTES, VALID_TERMS, bizDoc, docRec, draftKey, pageTitle, seed, storeKey } from './helpers'

const TAGS = ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']

async function check(page: Page) {
  const r = await new AxeBuilder({ page }).withTags(TAGS).analyze()
  const summary = r.violations.map((v) => `${v.id}: ${v.help} (${v.nodes.length}) ${v.nodes.slice(0, 3).map((n) => n.target.join(' ')).join(' | ')}`)
  expect(summary).toEqual([])
}

for (const scheme of ['light', 'dark'] as const) {
  test.describe(`axe（WCAG 2.1 A・AA）${scheme}`, () => {
    test.use({ colorScheme: scheme })
    for (const r of ROUTES) {
      test(`空の状態 #/${r}`, async ({ page }) => {
        await seed(page, {}, r)
        await check(page)
      })
    }

    test('サンプルを入れた一覧・集計・ホーム・書類の画面', async ({ page }) => {
      await seed(page, {}, '', { guide: true })
      await expect(page.getByRole('dialog', { name: 'はじめての方へ' })).toBeVisible()
      await check(page)
      await page.getByRole('button', { name: 'サンプルを入れて試す' }).click()
      await expect(page.getByTestId('doc-row').first()).toBeVisible()
      await check(page)
      for (const r of ['home', 'stats']) {
        await page.goto(`./#/${r}`)
        await expect(pageTitle(page)).toBeVisible()
        await check(page)
      }
      await page.getByRole('button', { name: '表で見る' }).click()
      await check(page)
      await page.goto('./#/list')
      await page.locator('.doc-row__title').first().click()
      await expect(page.locator('.print-sheet')).toBeVisible()
      await check(page)
    })

    test('入力済み・エラー表示中', async ({ page }) => {
      const inv = docRec('invoice', bizDoc('invoice', { withholding: 'on', template: 'modern', registrationNumber: '1234' }), { status: 'issued' })
      await seed(page, {
        [draftKey('terms')]: { ...VALID_TERMS, clientName: '', paymentMethod: 'note' },
        [storeKey('docs')]: [inv],
        [storeKey('parties')]: [{ id: 'p', name: '株式会社サンプル', address: '東京', memo: 'メモ', honorific: '御中', contact: '', paymentTerms: 'end-1-end' }],
        [storeKey('items')]: [{ id: 'i', description: 'ロゴ', unitPrice: '1000', unit: '式', rate: 'standard' }],
      })
      await expect(page.locator('.issue--error').first()).toBeVisible()
      await check(page)
      await page.goto(`./#/doc/${inv.id}`)
      await expect(page.locator('.issue--error').first()).toBeVisible()
      await check(page)
      await page.goto('./#/book')
      await check(page)
    })

    test('用途別ページ', async ({ page }) => {
      await seed(page, {}, 'home')
      for (const p of ALL_PAGES) {
        await page.goto(`./${p.path}`)
        await expect(page.locator('#hero-h')).toBeVisible()
        await check(page)
      }
    })
  })
}
