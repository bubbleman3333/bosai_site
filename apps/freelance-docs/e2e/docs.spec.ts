import { expect, test, type Page } from '@playwright/test'
import { DOCS_KEY, pageTitle, readLs, seed, storeKey } from './helpers'

const PROFILE = { name: '山田デザイン 山田花子', registrationNumber: 'T7000012050002', address: '東京都千代田区', bankInfo: '〇〇銀行 普通 1234567' }

async function expectOnlySheet(page: Page) {
  await page.emulateMedia({ media: 'print' })
  for (const sel of ['.site-header', '.site-footer', 'form.form', '.prereg', '.issues', '.editor__head', '.preview-frame__bar']) {
    const loc = page.locator(sel)
    if ((await loc.count()) > 0) await expect(loc.first()).toBeHidden()
  }
  await expect(page.locator('.print-sheet')).toBeVisible()
  await page.emulateMedia({ media: 'screen' })
}

const KINDS = [
  { kind: 'quote', label: '見積書', title: '御見積書', amount: '御見積金額' },
  { kind: 'order', label: '発注書', title: '発注書', amount: '発注金額' },
  { kind: 'delivery', label: '納品書', title: '納品書', amount: '納品金額' },
  { kind: 'invoice', label: '請求書', title: '請求書', amount: 'ご請求金額' },
  { kind: 'receipt', label: '領収書', title: '領収書', amount: '金額' },
] as const

for (const k of KINDS) {
  test(`${k.label}: 作成 → 自動保存 → 一覧 → 印刷プレビュー`, async ({ page }) => {
    await seed(page, { [storeKey('profile')]: PROFILE }, `new/${k.kind}`)
    await expect(pageTitle(page)).toContainText(k.label)
    // 自分の情報と番号が自動で入る
    await expect(page.locator('#issuerName')).toHaveValue(PROFILE.name)
    await expect(page.locator('#invoiceNumber')).toHaveValue(/-\d{6}-001$/)
    await page.fill('#buyerName', '株式会社サンプル')
    await page.fill('#items\\.0\\.description', 'ロゴデザイン一式')
    await page.fill('#items\\.0\\.unitPrice', '１００，０００') // 全角・カンマも受け付ける
    await expect(page.locator('#items\\.0\\.unitPrice')).toHaveValue('100000')
    const sheet = page.locator('.print-sheet')
    await expect(sheet.locator('.sheet__title')).toHaveText(k.title)
    await expect(sheet.getByTestId('billed-amount')).toHaveText('110,000円')
    await expect(sheet).toContainText('株式会社サンプル')
    await expect(page.getByTestId('saved')).toContainText('保存しました')
    await expect(page).toHaveURL(/#\/doc\/[\w-]+$/)
    expect(JSON.parse((await readLs(page, DOCS_KEY))!)).toHaveLength(1)
    await expect(page.getByTestId('page-count')).toHaveText('1')
    await expectOnlySheet(page)
    // 再読み込みしても残る
    await page.reload()
    await expect(page.locator('#buyerName')).toHaveValue('株式会社サンプル')
    await page.goto('./#/list')
    await expect(page.getByTestId('doc-row')).toHaveCount(1)
    await expect(page.getByTestId('doc-row')).toContainText(k.label)
    await expect(page.getByTestId('doc-row')).toContainText('110,000円')
  })
}

test('業務委託契約書: 条項の組み立てと印刷プレビュー', async ({ page }) => {
  await seed(page, { [storeKey('profile')]: PROFILE }, 'new/contract')
  await expect(page.locator('#contractorName')).toHaveValue(PROFILE.name)
  await page.fill('#clientName', '株式会社甲')
  await page.fill('#workDescription', 'Webサイトの制作')
  await page.fill('#rewardAmount', '300000')
  const sheet = page.locator('.print-sheet')
  await expect(sheet).toContainText('第一条（目的）')
  await expect(sheet).toContainText('金300,000円（消費税等別）')
  await expect(sheet).toContainText('秘密保持')
  await page.getByLabel('秘密保持の条項').uncheck()
  await expect(sheet).not.toContainText('（秘密保持）')
  await page.selectOption('#ip', 'retain')
  await expect(sheet).toContainText('乙に留保')
  await expect(page.getByTestId('saved')).toContainText('保存しました')
  await expectOnlySheet(page)
  await page.goto('./#/list')
  await expect(page.getByTestId('doc-row')).toContainText('業務委託契約書')
})

test('テンプレート・色・余白・ロゴの切り替えが書面に反映される', async ({ page }) => {
  await seed(page, { [storeKey('profile')]: PROFILE }, 'new/invoice')
  const sheet = page.locator('.print-sheet')
  for (const t of ['simple', 'modern', 'classic', 'standard']) {
    await page.selectOption('#template', t)
    await expect(sheet).toHaveAttribute('data-template', t)
  }
  await page.locator('.swatch', { hasText: 'えんじ' }).click()
  await expect(sheet).toHaveAttribute('style', /#8a2846/)
  await page.selectOption('#margin', 'wide')
  await expect(page.locator('.preview-frame__bar')).toContainText('余白 18mm')
})

test('Ctrl+Enter で明細を追加し、明細が多いと改ページの位置と枚数を表示する', async ({ page }) => {
  await seed(page, { [storeKey('profile')]: PROFILE }, 'new/invoice')
  await page.fill('#buyerName', 'A社')
  for (let i = 0; i < 3; i++) await page.keyboard.press('Control+Enter')
  await expect(page.locator('.item')).toHaveCount(4)
  await expect(page.locator('#items\\.3\\.description')).toBeFocused()
  const { bizDoc, docRec } = await import('./helpers')
  const items = Array.from({ length: 40 }, (_, i) => ({ description: `作業 ${i + 1}`, quantity: '1', unit: '式', unitPrice: '1000', rate: 'standard' as const }))
  const d = docRec('invoice', bizDoc('invoice', { items }))
  await seed(page, { [storeKey('docs')]: [d] }, `doc/${d.id}`)
  await expect(page.getByTestId('page-count')).toHaveText('2')
  await expect(page.locator('.page-guide').first()).toBeAttached()
  await page.getByLabel('改ページの位置を表示').uncheck()
  await expect(page.locator('.page-guide')).toHaveCount(0)
})
