import { expect, test } from '@playwright/test'
import { ALL_PAGES } from '../scripts/siteMeta.mjs'
import { ROUTES, VALID_TERMS, draftKey, pageTitle, seed } from './helpers'

test('全ルート・用途別ページでページ全体の横スクロールがない', async ({ page }) => {
  await seed(page, { [draftKey('terms')]: VALID_TERMS }, '', { guide: true })
  await page.getByRole('button', { name: 'サンプルを入れて試す' }).click()
  await expect(page.getByTestId('doc-row').first()).toBeVisible()
  const targets = [...ROUTES.map((r) => `./#/${r}`), ...ALL_PAGES.map((p) => `./${p.path}`)]
  for (const r of targets) {
    await page.goto(r)
    await expect(pageTitle(page)).toBeVisible()
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth)
    expect(over, r).toBeLessThanOrEqual(0)
  }
})
