import { expect, test } from '@playwright/test'
import { ROUTES, collectErrors, pageTitle, seed } from './helpers'

// 本番と同じ CSP（public/_headers）をかけて、ビルド結果が違反しないことを確かめる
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
      await expect(pageTitle(page)).not.toBeEmpty()
      await expect(page.getByText('税務・法律上の助言ではありません').first()).toBeVisible()
      await expect(page.locator('.footer-links a[href="#/legal/privacy"]')).toBeVisible()
      expect(errors).toEqual([])
    })
  }
})

test('不明なハッシュはホーム、旧版の #/invoice は新しい請求書', async ({ page }) => {
  await seed(page, {}, 'no-such-page')
  await expect(page.getByRole('heading', { name: '書類をつくる' })).toBeVisible()
  await page.goto('./#/invoice')
  await expect(pageTitle(page)).toContainText('請求書')
  await page.goto('./#/history')
  await expect(pageTitle(page)).toHaveText('発行した書類')
})

test('タブで画面を切り替えられる', async ({ page }) => {
  await seed(page, {}, 'home')
  const nav = page.getByRole('navigation', { name: '機能' })
  await nav.getByRole('link', { name: '計算' }).click()
  await expect(pageTitle(page)).toHaveText('源泉徴収税額の計算')
  await page.getByRole('navigation', { name: '計算の画面' }).getByRole('link', { name: '2割・3割特例' }).click()
  await expect(pageTitle(page)).toHaveText('2割特例・3割特例の判定')
  await nav.getByRole('link', { name: '取引先・品目' }).click()
  await expect(pageTitle(page)).toHaveText('取引先・品目・自分の情報')
  await nav.getByRole('link', { name: '書類一覧' }).click()
  await expect(pageTitle(page)).toHaveText('発行した書類')
})
