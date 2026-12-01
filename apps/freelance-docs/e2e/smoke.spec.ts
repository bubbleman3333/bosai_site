import { expect, test } from '@playwright/test'
import { ROUTES, collectErrors, seed } from './helpers'

// public/_headers と同じ CSP をかけて、ビルド結果が違反しないことを確かめる
const CSP = "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; script-src 'self'; connect-src 'self'; frame-ancestors 'none'"

test.describe('全ルートが開く', () => {
  for (const r of ROUTES) {
    test(`#/${r}`, async ({ page }) => {
      await page.route('**/*', async (route) => {
        const res = await route.fetch()
        const headers = { ...res.headers() }
        if ((headers['content-type'] ?? '').includes('text/html')) headers['content-security-policy'] = CSP
        await route.fulfill({ response: res, headers })
      })
      const errors = collectErrors(page)
      await page.addInitScript(() => {
        document.addEventListener('securitypolicyviolation', (e) => console.error(`CSP violation: ${e.violatedDirective} ${e.blockedURI}`))
      })
      await seed(page, {}, r)
      await expect(page.locator('main h1').first()).not.toBeEmpty()
      await expect(page.getByText('税務・法律上の助言ではありません').first()).toBeVisible()
      await expect(page.getByText('各規定の出典と最終確認日')).toBeVisible()
      await expect(page.locator('.site-footer a[href^="https://www.nta.go.jp"]').first()).toBeVisible()
      await expect(page.locator('.footer-links a[href="#/legal/privacy"]')).toBeVisible()
      expect(errors).toEqual([])
    })
  }
})

test('不明なハッシュは明示書に戻る', async ({ page }) => {
  await page.goto('/#/no-such-page')
  await expect(page.locator('main h1')).toHaveText('取引条件明示書（フリーランス法）')
})

test('タブで画面を切り替えられる', async ({ page }) => {
  await seed(page)
  await page.getByRole('navigation', { name: '機能' }).getByRole('link', { name: '計算' }).click()
  await expect(page.locator('main h1')).toHaveText('登録番号チェック')
  await page.getByRole('navigation', { name: '計算の画面' }).getByRole('link', { name: '2割・3割特例' }).click()
  await expect(page.locator('main h1')).toHaveText('2割特例・3割特例の判定')
  await page.getByRole('navigation', { name: '機能' }).getByRole('link', { name: '台帳' }).click()
  await expect(page.locator('main h1')).toHaveText('台帳')
})
