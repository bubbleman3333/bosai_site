import { expect, test } from '@playwright/test'
import { VALID_TERMS, draftKey, seed } from './helpers'

test('記録→一覧→CSV→複製→削除', async ({ page }) => {
  await seed(page, { [draftKey('terms')]: VALID_TERMS })
  await page.getByRole('button', { name: '発行を記録する' }).click()
  await page.selectOption('#rec-via-terms', 'chat')
  await page.fill('#rec-memo-terms', 'Slackで送付')
  await page.getByRole('button', { name: 'この内容で記録' }).click()
  await expect(page.getByText('履歴に記録しました。')).toBeVisible()

  await page.goto('/#/history')
  await page.reload()
  const list = page.getByRole('list', { name: '履歴の一覧' })
  await expect(list).toContainText('山田デザイン')
  await expect(list).toContainText('チャット・SNS')

  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '履歴をCSVで保存' }).click()])
  const text = (await (await dl.createReadStream()).toArray()).map(String).join('')
  expect(text).toContain('取引条件明示書,山田デザイン,2026-11-01,,チャット・SNS')
  expect(text).toContain('Slackで送付')

  await page.evaluate((k) => localStorage.removeItem(k), draftKey('terms'))
  await page.getByRole('button', { name: '下書きに複製' }).click()
  await expect(page).toHaveURL(/#\/terms$/)
  await expect(page.locator('#clientName')).toHaveValue('株式会社サンプル')

  await page.goto('/#/history')
  page.once('dialog', (d) => d.accept())
  await page.getByRole('button', { name: '山田デザインの記録を削除' }).click()
  await expect(page.getByText('まだ記録がありません。')).toBeVisible()
})
