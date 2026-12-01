import { expect, test } from '@playwright/test'
import { bizDoc, docRec, seed, storeKey } from './helpers'

const PARTY = { id: 'p1', name: '株式会社サンプル商事', address: '東京都港区1-2-3', memo: '', honorific: '御中', contact: '', paymentTerms: '20-1-end' }
const ITEM = { id: 'i1', description: 'Webバナー制作', unitPrice: '15000', unit: '点', rate: 'standard' }

test('取引先・品目の候補から入れると、住所・支払条件・単価が入り、期日を計算する', async ({ page }) => {
  await seed(page, { [storeKey('parties')]: [PARTY], [storeKey('items')]: [ITEM] }, 'new/invoice')
  await page.fill('#transactionDate', '2026-11-25')
  await page.fill('#buyerName', '株式会社サンプル商事')
  await expect(page.locator('#buyerAddress')).toHaveValue('東京都港区1-2-3')
  await expect(page.locator('#paymentTerms')).toHaveValue('20-1-end')
  // 11/25 は 20日締めの翌月分 → 2027年1月末
  await expect(page.locator('#paymentDueDate')).toHaveValue('2027-01-31')
  await page.fill('#items\\.0\\.description', 'Webバナー制作')
  await expect(page.locator('#items\\.0\\.unitPrice')).toHaveValue('15000')
  await expect(page.locator('#items\\.0\\.unit')).toHaveValue('点')
  // 支払条件を変えると期日も変わる・銀行休業日の扱い（設定）
  await page.selectOption('#paymentTerms', 'end-1-end')
  await expect(page.locator('#paymentDueDate')).toHaveValue('2026-12-31')
  // 期日を手で変えると「手で入力」になる
  await page.fill('#paymentDueDate', '2026-12-20')
  await expect(page.locator('#paymentTerms')).toHaveValue('')
  // 品目から追加
  await page.getByLabel('品目から追加').selectOption({ label: 'Webバナー制作（15,000円）' })
  await expect(page.locator('#items\\.1\\.unitPrice')).toHaveValue('15000')
})

test('新しい宛先と明細を取引先・品目に登録できる', async ({ page }) => {
  await seed(page, {}, 'new/quote')
  await page.fill('#buyerName', '新規商店')
  await page.getByRole('button', { name: 'この宛先を取引先に登録' }).click()
  await expect(page.getByText('「新規商店」を取引先に登録しました。')).toBeVisible()
  await page.fill('#items\\.0\\.description', '撮影')
  await page.fill('#items\\.0\\.unitPrice', '30000')
  await page.getByRole('button', { name: '明細1行目を品目に登録' }).click()
  await page.goto('./#/book')
  await expect(page.getByRole('list', { name: '取引先の一覧' })).toContainText('新規商店')
  await expect(page.getByRole('list', { name: '品目の一覧' })).toContainText('撮影')
})

test('税率の混在（10%・8%・対象外）と源泉徴収（100万円超で20.42%）', async ({ page }) => {
  await seed(page, {}, 'new/invoice')
  await page.fill('#items\\.0\\.description', '制作費')
  await page.fill('#items\\.0\\.unitPrice', '1500000')
  await page.getByRole('button', { name: '＋ 明細を追加' }).click()
  await page.fill('#items\\.1\\.description', '茶菓子')
  await page.fill('#items\\.1\\.unitPrice', '1080')
  await page.selectOption('#items\\.1\\.rate', 'reduced')
  await page.getByRole('button', { name: '＋ 明細を追加' }).click()
  await page.fill('#items\\.2\\.description', '交通費（立替）')
  await page.fill('#items\\.2\\.unitPrice', '500')
  await page.selectOption('#items\\.2\\.rate', 'exempt')
  const sheet = page.locator('.print-sheet')
  await expect(sheet.locator('.sheet__summary')).toContainText('10%対象')
  await expect(sheet.locator('.sheet__summary')).toContainText('8%対象（軽減税率）')
  await expect(sheet.locator('.sheet__summary')).toContainText('対象外（立替金など）')
  await expect(sheet).toContainText('※は軽減税率対象')
  await page.selectOption('#withholding', 'on')
  await expect(page.getByTestId('withholding-total')).toHaveText('204,420円')
  await expect(page.getByLabel('源泉徴収税額の内訳')).toContainText('100万円を超える部分 × 20.42%')
  // 対象は税抜の課税分 1,501,080円 → 102,100 + 501,080×20.42%（102,320）＝204,420円
  // 差引: 1,650,000 + 1,166 + 500 − 204,420
  await expect(sheet.getByTestId('net-payable')).toHaveText('1,447,246円')
  // 端数処理
  await page.fill('#items\\.1\\.unitPrice', '1015')
  await page.selectOption('#rounding', 'round')
  await expect(sheet.locator('.sheet__summary tr', { hasText: '8%対象' })).toContainText('81円')
  await page.selectOption('#rounding', 'floor')
  await expect(sheet.locator('.sheet__summary tr', { hasText: '8%対象' })).toContainText('81円')
})

test('元に戻す・やり直す（ボタンとキーボード）', async ({ page }) => {
  await seed(page, {}, 'new/invoice')
  await page.fill('#buyerName', 'A社')
  await page.locator('#subject').click()
  await page.fill('#subject', '件名1')
  await page.getByRole('button', { name: '↶ 元に戻す' }).click()
  await expect(page.locator('#subject')).toHaveValue('')
  await page.getByRole('button', { name: '↷ やり直す' }).click()
  await expect(page.locator('#subject')).toHaveValue('件名1')
  await page.keyboard.press('Control+z')
  await expect(page.locator('#subject')).toHaveValue('')
  await page.keyboard.press('Control+Shift+z')
  await expect(page.locator('#subject')).toHaveValue('件名1')
  await page.keyboard.press('Control+s')
  await expect(page.getByRole('status').filter({ hasText: '保存しました。' })).toBeVisible()
})

test('キーボード操作の一覧（?）と Alt+N', async ({ page }) => {
  await seed(page, {}, 'home')
  await page.keyboard.press('Shift+?')
  await expect(page.getByRole('dialog', { name: 'キーボード操作' })).toBeVisible()
  await page.keyboard.press('Escape')
  await expect(page.getByRole('dialog', { name: 'キーボード操作' })).toBeHidden()
  await page.keyboard.press('Alt+n')
  await expect(page).toHaveURL(/#\/new\/invoice$/)
})

test('採番の形式を設定で変えると、新しい書類に反映される', async ({ page }) => {
  const prev = docRec('invoice', bizDoc('invoice', { invoiceNumber: 'No-0041' }), { status: 'issued' })
  await seed(page, { [storeKey('docs')]: [prev] }, 'settings')
  await page.fill('#num-invoice', 'No-{NNNN}')
  await expect(page.locator('#num-invoice-next')).toHaveText('次の番号: No-0042')
  await page.goto('./#/new/invoice')
  await expect(page.locator('#invoiceNumber')).toHaveValue('No-0042')
  // 前回の請求書を複製して始める
  await page.getByRole('button', { name: /前回の請求書（株式会社サンプル）を複製して始める/ }).click()
  await expect(page.locator('#buyerName')).toHaveValue('株式会社サンプル')
  await expect(page.locator('#invoiceNumber')).toHaveValue('No-0042')
})

test('ダークモードの切り替えは保存され、次に開いたときも同じ', async ({ page }) => {
  await seed(page, {}, 'home')
  await page.getByRole('button', { name: 'ダークモードにする' }).click()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  await page.reload()
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark')
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  expect(bg).toBe('rgb(17, 22, 31)')
  // 書面のプレビューは白のまま
  await page.goto('./#/new/invoice')
  expect(await page.locator('.preview-frame__paper').evaluate((el) => getComputedStyle(el).backgroundColor)).toBe('rgb(255, 255, 255)')
})

test('源泉徴収の計算（額面から・手取りから）', async ({ page }) => {
  await seed(page, {}, 'gensen')
  await page.fill('#g-amount', '1500000')
  await expect(page.getByTestId('g-tax-amount')).toHaveText('−204,200円')
  await page.getByText('手取りから逆算').click()
  await page.fill('#g-amount', '99790')
  await expect(page.getByTestId('g-base')).toHaveText('100,000円')
  await expect(page.getByTestId('g-net')).toHaveText('99,790円')
})
