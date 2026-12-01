import { expect, test } from '@playwright/test'
import { seed } from './helpers'

test('登録番号チェック', async ({ page }) => {
  await seed(page, {}, 'regnum')
  await page.fill('#regnum', 'ｔ７０００−０１２０−５０００２')
  await expect(page.locator('.result__title')).toHaveText('形式とチェックデジットは正しい番号です')
  await page.fill('#regnum', 'T1234567890123')
  await expect(page.locator('.result__title')).toContainText('一致しません')
  await page.fill('#regnum', '7000012050002')
  await expect(page.locator('.result__title')).toHaveText('形式が違います')
  await expect(page.getByRole('link', { name: '適格請求書発行事業者公表サイト' }).first()).toHaveAttribute('href', 'https://www.invoice-kohyo.nta.go.jp/')
})

test('経過措置（1件）', async ({ page }) => {
  await seed(page, {}, 'transitional')
  await page.fill('#tx-date', '2026-11-30')
  await page.fill('#tx-amount', '110000')
  await expect(page.locator('.calc-result__big')).toContainText('7,000円')
  await expect(page.locator('tr.is-current')).toContainText('70%')
  await page.fill('#tx-date', '2026-09-30')
  await expect(page.locator('.calc-result__big')).toContainText('8,000円')
})

test('経過措置（年間集計・上限超過）', async ({ page }) => {
  await seed(page, {}, 'transitional')
  await page.getByRole('tab', { name: '年間でまとめて計算' }).click()
  await page.fill('#yr-start', '2027-01-01')
  await page.fill('#yr-end', '2027-12-31')
  await page.fill('#yr-date-0', '2027-02-01')
  await page.fill('#yr-amount-0', '60000000')
  await page.getByRole('button', { name: '＋ 行を追加' }).click()
  await page.fill('#yr-date-1', '2027-06-01')
  await page.fill('#yr-amount-1', '60,000,000')
  await expect(page.getByTestId('year-total')).toHaveText('6,363,635円')
  await expect(page.locator('tr.is-over')).toContainText('20,000,000円（上限超過）')
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByTestId('year-calc').getByRole('button', { name: 'CSVで保存' }).click()])
  const text = (await (await dl.createReadStream()).toArray()).map(String).join('')
  expect(text).toContain('合計,120000000,,100000000,20000000,,6363635')
})

test.describe('2割・3割特例', () => {
  test('T-L1 個人2026年は2割', async ({ page }) => {
    await seed(page, {}, 'relief')
    await page.fill('#rl-base', '8000000')
    await page.fill('#rl-tax', '500000')
    await expect(page.getByTestId('relief-result')).toHaveAttribute('data-result', 'two')
    await expect(page.getByTestId('relief-payable')).toHaveText('100,000円')
    await expect(page.locator('.source-note')).toContainText('最終確認日')
  })
  test('T-L2 個人2027年は3割', async ({ page }) => {
    await seed(page, {}, 'relief')
    await page.fill('#rl-start', '2027-01-01')
    await page.fill('#rl-end', '2027-12-31')
    await page.fill('#rl-base', '8000000')
    await page.fill('#rl-tax', '500000')
    await expect(page.getByTestId('relief-result')).toHaveAttribute('data-result', 'three')
    await expect(page.getByTestId('relief-payable')).toHaveText('150,000円')
  })
  test('T-L6 法人2026年10月開始は対象外', async ({ page }) => {
    await seed(page, {}, 'relief')
    await page.getByLabel('法人', { exact: true }).check()
    await page.fill('#rl-start', '2026-10-01')
    await page.fill('#rl-end', '2027-09-30')
    await page.fill('#rl-base', '8000000')
    await expect(page.getByTestId('relief-result')).toHaveAttribute('data-result', 'none')
    await expect(page.getByTestId('relief-result')).toContainText('法人')
  })
})
