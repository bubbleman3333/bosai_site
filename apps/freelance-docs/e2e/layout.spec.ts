import { expect, test } from '@playwright/test'
import { BASE_INVOICE, VALID_TERMS, draftKey, seed, storeKey , pageTitle } from './helpers'

// ラジオ・チェックボックスのラベルが1〜2文字ごとに縦に折り返さないこと（短いラベルは1行に収まる）
test('ラジオ・チェックボックスの短いラベルは1行に収まる', async ({ page }) => {
  await seed(page, {
    [draftKey('terms')]: VALID_TERMS,
    [draftKey('invoice')]: BASE_INVOICE,
    [storeKey('profile')]: { name: '山田', registrationNumber: '', address: '', bankInfo: '', logo: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=' },
  })
  const checked: string[] = []
  for (const route of ['relief', 'terms', 'new/invoice']) {
    await page.goto(`./#/${route}`)
    await expect(pageTitle(page)).toBeVisible()
    const labels = page.locator('main label.check')
    const n = await labels.count()
    expect(n, route).toBeGreaterThan(0)
    for (let i = 0; i < n; i++) {
      const label = labels.nth(i)
      if (!(await label.isVisible())) continue
      const text = (await label.innerText()).trim()
      if (text.length > 20) continue // 長い文は折り返してよい
      const { height, lineHeight } = await label.evaluate((el) => ({
        height: el.getBoundingClientRect().height,
        lineHeight: parseFloat(getComputedStyle(el).lineHeight),
      }))
      expect(height, `${route}: 「${text}」`).toBeLessThan(lineHeight * 1.5)
      checked.push(text)
    }
  }
  expect(checked).toEqual(expect.arrayContaining(['個人事業者', '法人', '検査をする', '未定', 'ロゴを表示']))
})
