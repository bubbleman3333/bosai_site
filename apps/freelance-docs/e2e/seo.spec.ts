import { expect, test } from '@playwright/test'
import { ALL_PAGES } from '../scripts/siteMeta.mjs'
import { pageTitle, seed } from './helpers'

const SITE = 'https://bubbleman3333.github.io/bosai_site/freelance-docs/'

for (const p of ALL_PAGES) {
  test(`ページ「${p.name}」: title・canonical・OGP・構造化データ・本文（JS なしでも読める）`, async ({ browser, baseURL }) => {
    const ctx = await browser.newContext({ javaScriptEnabled: false, baseURL })
    const page = await ctx.newPage()
    const res = await page.goto(`./${p.path}`)
    expect(res?.status()).toBe(200)
    await expect(page).toHaveTitle(p.title)
    await expect(page.locator('link[rel=canonical]')).toHaveAttribute('href', SITE + p.path)
    await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', SITE + p.path)
    await expect(page.locator('meta[property="og:image"]')).toHaveAttribute('content', `${SITE}ogp.png`)
    await expect(page.locator('meta[name=description]')).toHaveAttribute('content', p.description)
    await expect(page.locator('meta[name=robots]')).toHaveAttribute('content', /^index, follow/)
    await expect(page.getByRole('heading', { level: 1 })).toHaveText(p.h1)
    const ld = (await page.locator('script[type="application/ld+json"]').allTextContents()).map((x) => JSON.parse(x))
    expect(ld.map((x) => x['@type'])).toEqual(p.id === 'top' ? ['WebApplication', 'FAQPage'] : ['BreadcrumbList', 'FAQPage'])
    expect(ld[1].mainEntity).toHaveLength(p.faq.length)
    for (const q of p.faq) await expect(page.locator('.faq summary', { hasText: q.q })).toHaveCount(1)
    await expect(page.getByRole('heading', { name: '使い方' })).toBeVisible()
    await expect(page.getByRole('heading', { name: '入力した内容は外部に送信しません' })).toBeVisible()
    await expect(page.locator('.related a')).toHaveCount(ALL_PAGES.length - 1)
    if (p.id !== 'top') await expect(page.getByRole('navigation', { name: 'パンくずリスト' }).getByRole('link')).toHaveAttribute('href', '/bosai_site/freelance-docs/')
    await ctx.close()
  })
}

test('用途別ページは、その書類の画面で開く（説明は下に残る）', async ({ page }) => {
  await seed(page, {}, 'home')
  for (const p of ALL_PAGES.filter((x) => x.id !== 'top')) {
    await page.goto(`./${p.path}`)
    await expect(page.locator('#hero-h')).toHaveText(p.h1)
    // 画面の見出しは h2（ページの h1 は1つだけ）
    await expect(page.locator('h1')).toHaveCount(1)
    await expect(page.locator('#seo-body')).toBeVisible()
    if (p.route.startsWith('new/')) await expect(page.locator('.print-sheet')).toBeVisible()
  }
  await page.goto('./ryoshusho/')
  await expect(page.locator('main .page-title')).toContainText('領収書')
  await page.goto('./gensen-keisan/')
  await expect(page.locator('main .page-title')).toHaveText('源泉徴収税額の計算')
  // ほかの画面へ移ると、ランディングの説明は隠れて画面の見出しが h1 になる
  await page.getByRole('navigation', { name: '機能' }).getByRole('link', { name: '書類一覧' }).click()
  await expect(page.locator('#hero-h')).toBeHidden()
  await expect(pageTitle(page)).toHaveText('発行した書類')
  await expect(page.locator('main h1:visible')).toHaveText('発行した書類')
})

test('sitemap.xml・robots.txt・OGP 画像・manifest', async ({ request }) => {
  const sm = await (await request.get('sitemap.xml')).text()
  for (const p of ALL_PAGES) expect(sm).toContain(`<loc>${SITE}${p.path}</loc>`)
  expect(sm.match(/<loc>/g)).toHaveLength(ALL_PAGES.length)
  const robots = await (await request.get('robots.txt')).text()
  expect(robots).toContain(`Sitemap: ${SITE}sitemap.xml`)
  for (const f of ['ogp.png', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png', 'favicon.svg', 'theme-init.js', 'manifest.webmanifest']) {
    expect((await request.get(f)).status(), f).toBe(200)
  }
})

test('法務ページの連絡先はビルド時の環境変数から', async ({ page }) => {
  await seed(page, {}, 'legal/tokushoho')
  await expect(page.locator('main')).toContainText('contact@example.com')
})

test('入力した内容を外部に送信しない（全画面を回って外部通信 0 件）', async ({ page, baseURL }) => {
  const foreign: string[] = []
  const posts: string[] = []
  page.on('request', (r) => {
    const u = new URL(r.url())
    if (u.origin !== new URL(baseURL!).origin && !['data:', 'blob:'].includes(u.protocol)) foreign.push(r.url())
    if (r.method() !== 'GET') posts.push(r.url())
  })
  await seed(page, {}, 'new/invoice')
  await page.fill('#buyerName', '秘密の取引先')
  await page.fill('#items\\.0\\.description', '秘密の案件')
  await page.fill('#items\\.0\\.unitPrice', '123456')
  await expect(page.getByTestId('saved')).toContainText('保存しました')
  for (const p of ALL_PAGES) await page.goto(`./${p.path}`)
  for (const r of ['list', 'stats', 'book', 'settings']) await page.goto(`./#/${r}`)
  expect(foreign).toEqual([])
  expect(posts).toEqual([])
})
