import { expect, test } from '@playwright/test'
import fs from 'node:fs'
import { seed, storeKey, readLs } from './helpers'

test('取引先・品目を保存して請求書で呼び出し、削除すると選択欄から消える', async ({ page }) => {
  await seed(page, {}, 'book')
  await page.fill('#party-name', '株式会社サンプル')
  await page.getByRole('button', { name: '取引先を追加' }).click()
  await expect(page.getByRole('list', { name: '取引先の一覧' })).toContainText('株式会社サンプル')
  await page.fill('#item-desc', 'ロゴデザイン一式')
  await page.fill('#item-price', '100000')
  await page.getByRole('button', { name: '品目を追加' }).click()
  await expect(page.getByRole('list', { name: '品目の一覧' })).toContainText('ロゴデザイン一式')

  await page.reload()
  await page.goto('/#/invoice')
  await page.getByLabel('宛先を台帳から入れる').selectOption({ label: '株式会社サンプル' })
  await expect(page.locator('#buyerName')).toHaveValue('株式会社サンプル')
  await page.getByLabel('品目から追加').selectOption({ label: 'ロゴデザイン一式（100,000円）' })
  await expect(page.locator('.item')).toHaveCount(2)
  await expect(page.locator('#items\\.1\\.unitPrice')).toHaveValue('100000')

  await page.goto('/#/book')
  page.once('dialog', (d) => d.accept())
  await page.getByRole('button', { name: '株式会社サンプルを削除' }).click()
  await expect(page.getByText('まだ登録がありません。').first()).toBeVisible()
  await page.goto('/#/invoice')
  await expect(page.getByLabel('宛先を台帳から入れる')).toHaveCount(0)
})

test('請求書の宛先を台帳に保存できる', async ({ page }) => {
  await seed(page, {}, 'invoice')
  await page.fill('#buyerName', '株式会社テスト')
  await page.getByRole('button', { name: 'この宛先を台帳に保存' }).click()
  await expect(page.getByText('「株式会社テスト」を台帳に保存しました。')).toBeVisible()
  expect(await readLs(page, storeKey('parties'))).toContain('株式会社テスト')
})

test('バックアップの書き出しと読み込み', async ({ page }, testInfo) => {
  page.on('dialog', (d) => d.accept())
  await seed(page, { [storeKey('parties')]: [{ id: 'p1', name: 'A社', address: '', memo: '' }] }, 'book')
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'バックアップを書き出す' }).click()])
  const file = testInfo.outputPath('backup.json')
  await dl.saveAs(file)
  await page.getByRole('button', { name: 'すべてのデータを消す' }).click()
  await expect(page.getByText('すべてのデータを消しました。')).toBeVisible()
  // 出力先のパスに日本語（テスト名）が入るとブラウザにファイルが渡らないため、中身をバッファで渡す
  await page.locator('input[type=file][accept*="json"]').setInputFiles({ name: 'backup.json', mimeType: 'application/json', buffer: fs.readFileSync(file) })
  await expect(page.getByText('バックアップを読み込みました。')).toBeVisible()
  await expect(page.getByRole('list', { name: '取引先の一覧' })).toContainText('A社')
  expect(JSON.parse(fs.readFileSync(file, 'utf8')).parties[0].name).toBe('A社')

  await page.locator('input[type=file][accept*="json"]').setInputFiles({ name: 'bad.json', mimeType: 'application/json', buffer: Buffer.from('{"app":"x"}') })
  await expect(page.getByText('バックアップの形式が正しくありません')).toBeVisible()
  await expect(page.getByRole('list', { name: '取引先の一覧' })).toContainText('A社')
})

test('画像の受け付けと拒否', async ({ page }) => {
  await seed(page, {}, 'book')
  await page.getByTestId('upload-logo').setInputFiles({ name: 'x.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg/>') })
  await expect(page.getByRole('alert')).toContainText('SVG')
  await page.getByTestId('upload-logo').setInputFiles({ name: 'big.png', mimeType: 'image/png', buffer: Buffer.alloc(301 * 1024) })
  await expect(page.getByRole('alert')).toContainText('300KB')
  const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=', 'base64')
  await page.getByTestId('upload-seal').setInputFiles({ name: 'seal.png', mimeType: 'image/png', buffer: png })
  await expect(page.getByAltText('登録した印影')).toBeVisible()
  expect(await readLs(page, storeKey('profile'))).toContain('data:image/png;base64')
})
