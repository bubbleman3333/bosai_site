import { expect, test } from '@playwright/test'
import { BASE_INVOICE, DOCS_KEY, draftKey, pageTitle, readLs, seed, storeKey } from './helpers'

test('旧版のデータ（履歴・請求書の下書き）を消さずに書類一覧へ移す', async ({ page }) => {
  const history = [
    { id: 'h1', kind: 'invoice', counterpart: '旧A社', docDate: '2026-11-30', total: 110000, sentVia: 'email', sentAt: '2026-11-30', memo: '旧メモ', snapshot: { ...BASE_INVOICE, buyerName: '旧A社', items: [{ description: 'ロゴ', quantity: '1', unitPrice: '100000', rate: 'standard' }] }, createdAt: '2026-11-30T00:00:00.000Z' },
    { id: 'h2', kind: 'terms', counterpart: '旧B社', docDate: '2026-11-01', sentVia: 'chat', sentAt: '2026-11-02', memo: '', snapshot: { clientName: '旧B社', rewardAmount: '50000' }, createdAt: '2026-11-02T00:00:00.000Z' },
  ]
  const oldDraft = { ...BASE_INVOICE, buyerName: '下書きC社' }
  delete (oldDraft as Record<string, unknown>).withholdingBase
  await seed(page, { [storeKey('history')]: history, [draftKey('invoice')]: oldDraft }, 'list')
  await expect(page.getByTestId('doc-row')).toHaveCount(3)
  await expect(page.getByTestId('doc-row').filter({ hasText: '旧A社' })).toContainText('未入金')
  await expect(page.getByTestId('doc-row').filter({ hasText: '旧B社' })).toContainText('取引条件明示書')
  await expect(page.getByTestId('doc-row').filter({ hasText: '下書きC社' })).toContainText('下書き')
  // 元のキーは残っている
  expect(JSON.parse((await readLs(page, storeKey('history')))!)).toHaveLength(2)
  expect(await readLs(page, draftKey('invoice'))).toContain('下書きC社')
  expect(await readLs(page, storeKey('schema'))).toBe('2')
  // 開き直しても二重にならない
  await page.reload()
  await expect(page.getByTestId('doc-row')).toHaveCount(3)
  expect(JSON.parse((await readLs(page, DOCS_KEY))!)).toHaveLength(3)
  // 移した請求書を開いて編集できる
  await page.getByTestId('doc-row').filter({ hasText: '下書きC社' }).getByRole('link').click()
  await expect(pageTitle(page)).toContainText('請求書')
  await expect(page.locator('#items\\.0\\.description')).toHaveValue('ロゴデザイン一式')
  await expect(page.locator('.issues__title')).toContainText('必須漏れ 0件')
})

test('バックアップを書き出して、全消去のあと読み込むと元に戻る', async ({ page }) => {
  const { bizDoc, docRec } = await import('./helpers')
  await seed(page, { [storeKey('docs')]: [docRec('invoice', bizDoc('invoice'), { status: 'paid', paidAt: '2026-12-01' })] }, 'settings')
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'バックアップを書き出す' }).click()])
  const file = (await dl.path())!
  page.on('dialog', (d) => d.accept())
  await page.getByRole('button', { name: 'すべてのデータを消す' }).click()
  await page.goto('./#/list')
  await expect(page.getByTestId('doc-row')).toHaveCount(0)
  await page.goto('./#/settings')
  await page.locator('input[type=file][accept*="json"]').setInputFiles(file)
  await expect(page.getByText('バックアップを読み込みました。')).toBeVisible()
  await page.goto('./#/list')
  await expect(page.getByTestId('doc-row')).toContainText('入金済み')
})
