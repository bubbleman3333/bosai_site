import { expect, test } from '@playwright/test'
import { BASE_INVOICE, ROUTES, VALID_TERMS, draftKey, seed } from './helpers'

test('全ルートでページ全体の横スクロールがない', async ({ page }) => {
  await seed(page, { [draftKey('terms')]: VALID_TERMS, [draftKey('invoice')]: BASE_INVOICE })
  for (const r of ROUTES) {
    await page.goto(`/#/${r}`)
    await expect(page.locator('main h1').first()).toBeVisible()
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(over, r).toBeLessThanOrEqual(0)
  }
})
