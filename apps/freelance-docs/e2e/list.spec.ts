import { readFileSync } from 'node:fs'
import { expect, test } from '@playwright/test'
import { bizDoc, docRec, pageTitle, seed, storeKey } from './helpers'

const addDays = (n: number) => {
  const d = new Date()
  d.setDate(d.getDate() + n)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

test('初回ガイド → サンプル → 一覧・期日・集計・CSV', async ({ page }) => {
  await seed(page, {}, '', { guide: true })
  const dialog = page.getByRole('dialog', { name: 'はじめての方へ' })
  await expect(dialog).toBeVisible()
  await dialog.getByRole('button', { name: 'サンプルを入れて試す' }).click()
  await expect(dialog).toBeHidden()
  await expect(pageTitle(page)).toHaveText('発行した書類')
  await expect(page.getByTestId('doc-row')).toHaveCount(5)
  // 期日超過の印
  await expect(page.locator('.doc-row--overdue')).toHaveCount(1)
  // 絞り込み
  await page.selectOption('#f-status', 'unpaid')
  await expect(page.getByTestId('doc-row')).toHaveCount(2)
  await page.selectOption('#f-status', '')
  await page.keyboard.press('/')
  await expect(page.locator('#q')).toBeFocused()
  await page.keyboard.type('テスト')
  await expect(page.getByTestId('doc-row')).toHaveCount(2)
  await page.fill('#q', '')
  await page.selectOption('#f-kind', 'quote')
  await expect(page.getByTestId('doc-row')).toHaveCount(1)
  await page.selectOption('#f-kind', '')

  // ホーム: 期日が近い・過ぎた請求書（2件）
  await page.goto('./#/home')
  await expect(page.locator('.due-item')).toHaveCount(2)
  await expect(page.locator('.due-item--overdue')).toContainText('3日超過')
  await expect(page.locator('.due-item--soon')).toContainText('あと4日')
  // 2回目以降はガイドを出さない
  await page.reload()
  await expect(page.getByRole('dialog', { name: 'はじめての方へ' })).toBeHidden()

  // 未入金を入金済みにすると、期日の一覧から消える
  await page.goto('./#/list')
  const overdue = page.locator('.doc-row--overdue')
  await overdue.getByLabel('状態').selectOption('paid')
  await expect(page.getByRole('status').filter({ hasText: '入金済みにしました' })).toBeVisible()
  await page.goto('./#/home')
  await expect(page.locator('.due-item')).toHaveCount(1)

  // 集計: グラフと表、CSV
  await page.goto('./#/stats')
  await expect(page.locator('.chart svg')).toBeVisible()
  await page.getByRole('button', { name: '表で見る' }).click()
  await expect(page.getByTestId('sales-table').locator('tbody tr')).toHaveCount(12)
  const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '仕訳CSV（売上・入金）' }).click()])
  const csv = readFileSync((await dl.path())!, 'utf8')
  expect(csv.startsWith('﻿取引日,借方勘定科目')).toBe(true)
  expect(csv).toContain('売掛金')
  expect(csv).toContain('課税売上 8%（軽減）')
  expect(csv).toContain('普通預金')
  const [dl2] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '書類の一覧CSV' }).click()])
  expect(readFileSync((await dl2.path())!, 'utf8').split('\r\n').filter(Boolean)).toHaveLength(6)

  // サンプルをまとめて削除
  await page.getByRole('button', { name: 'サンプルを削除' }).click()
  await page.goto('./#/list')
  await expect(page.getByTestId('doc-row')).toHaveCount(0)
})

test('請求書の画面で入金済みにする・まとめて削除', async ({ page }) => {
  const a = docRec('invoice', bizDoc('invoice', { invoiceNumber: 'A-1', paymentDueDate: addDays(2) }), { status: 'issued' })
  const b = docRec('invoice', bizDoc('invoice', { invoiceNumber: 'B-1', buyerName: 'B社' }), { status: 'draft' })
  await seed(page, { [storeKey('docs')]: [a, b] }, `doc/${a.id}`)
  await page.getByRole('button', { name: '入金済みにする' }).click()
  await expect(page.locator('#doc-status')).toHaveValue('paid')
  await expect(page.locator('#paidAt')).not.toHaveValue('')
  await page.goto('./#/list')
  page.on('dialog', (d) => d.accept())
  await page.getByLabel('請求書 B社を選ぶ').check()
  await page.getByRole('button', { name: '選んだ1件を削除' }).click()
  await expect(page.getByTestId('doc-row')).toHaveCount(1)
  await expect(page.getByTestId('doc-row')).toContainText('入金済み')
})

test('印刷後に「発行済み（未入金）にする」を案内する', async ({ page }) => {
  const a = docRec('invoice', bizDoc('invoice'))
  await seed(page, { [storeKey('docs')]: [a] }, `doc/${a.id}`)
  await page.evaluate(() => {
    window.print = () => {}
  })
  await page.getByRole('button', { name: '印刷・PDFで保存' }).click()
  await page.getByRole('button', { name: '発行済み（未入金）にする' }).click()
  await expect(page.locator('#doc-status')).toHaveValue('issued')
})
