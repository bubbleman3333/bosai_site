import { expect, test } from '@playwright/test';
import { createGroup } from './helpers.ts';

test('無料版は 3 グループまで。4 つ目で Pro の案内', async ({ page }) => {
  for (const n of ['G1', 'G2', 'G3']) await createGroup(page, n, ['A', 'B']);
  await page.goto('./');
  await expect(page.getByText('無料版 3/3')).toBeVisible();
  await page.getByRole('button', { name: '＋ 新しいグループを作る' }).click();
  const dialog = page.getByRole('dialog', { name: 'Tatekae Pro（準備中）' });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('3 つまで');
  const mail = await dialog.getByRole('link', { name: 'メールで事前登録する' }).getAttribute('href');
  expect(mail).toMatch(/^mailto:contact@example\.com\?subject=/);
  expect(decodeURIComponent(mail!)).toContain('【Pro 事前登録】Tatekae');
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
});

test('CSV 出力は Pro（無料版では案内、Pro 有効ならダウンロード）', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('button', { name: 'サンプル（台湾旅行）で試してみる' }).click();
  await page.getByRole('button', { name: 'CSV で書き出す' }).click();
  await expect(page.getByRole('dialog')).toContainText('CSV 出力は Pro 版の機能です');
  await page.getByRole('button', { name: '閉じる' }).click();

  await page.evaluate(() => localStorage.setItem('tatekae:pro', '1'));
  await page.reload();
  const [download] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'CSV で書き出す' }).click()]);
  // ファイル名（日本語）はこのコンテナのロケールでは "download" になるため、中身で確かめる
  const { readFileSync } = await import('node:fs');
  const csv = readFileSync((await download.path())!, 'utf8');
  expect(csv.startsWith('\uFEFF日付,カテゴリ,メモ,立て替えた人')).toBe(true);
  expect(csv).toContain('ホテル 2 泊');
  expect(csv).toContain('精算,,払う人,受け取る人,金額(JPY)');
});

test('フッター: お問い合わせ・規約・ポリシー', async ({ page }) => {
  await page.goto('./');
  const footer = page.locator('.site-footer');
  const mail = await footer.getByRole('link', { name: 'お問い合わせ' }).getAttribute('href');
  expect(decodeURIComponent(mail!)).toBe('mailto:contact@example.com?subject=【お問い合わせ】Tatekae');
  await footer.getByRole('link', { name: '利用規約' }).click();
  await expect(page.getByRole('heading', { level: 1, name: '利用規約' })).toBeVisible();
  await expect(page.locator('main')).toContainText('【運営者名】');
  await expect(page.locator('main')).toContainText('contact@example.com');
  await page.locator('.site-footer').getByRole('link', { name: 'プライバシーポリシー' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'プライバシーポリシー' })).toBeVisible();
  await page.locator('.site-footer').getByRole('link', { name: 'トップ' }).click();
  await expect(page.getByRole('heading', { level: 1 })).toContainText('割り勘・立替の精算');
});
