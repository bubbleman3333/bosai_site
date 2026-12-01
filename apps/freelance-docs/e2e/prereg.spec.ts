import { expect, test } from '@playwright/test'
import { ROUTES, seed , pageTitle } from './helpers'

test('事前登録は決済なし・外部への通信なし', async ({ page, baseURL }) => {
  const foreign: string[] = []
  page.on('request', (r) => {
    const u = new URL(r.url())
    if (u.origin !== new URL(baseURL!).origin && !u.protocol.startsWith('data') && !u.protocol.startsWith('blob')) foreign.push(r.url())
  })
  await seed(page, {}, 'home')
  await page.getByRole('button', { name: /事前登録する/ }).click()
  await expect(page.getByRole('status').filter({ hasText: '決済は発生しません' })).toBeVisible()
  await expect(page.getByText('公開時に受付を開始します。')).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem('freelance-docs:prereg-clicks'))).toBe('1')
  for (const r of ROUTES) {
    await page.goto(`./#/${r}`)
    await expect(pageTitle(page)).toBeVisible()
  }
  expect(foreign).toEqual([])
})
