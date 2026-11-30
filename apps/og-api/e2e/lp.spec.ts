import { expect, test } from '@playwright/test';
import { collectErrors, noHorizontalScroll, waitPreview } from './helpers';

const REPORTED = '個人開発で月収10万円を目指すために本当に必要だったこと';

test('1. LP 表示: 見出し・デモ・料金表・FAQ、コンソールエラー 0、横スクロールなし', async ({ page }) => {
  const errors = collectErrors(page);
  await page.goto('/');
  await expect(page.getByRole('heading', { level: 1 })).toContainText('URL ひとつで');
  await expect(page.locator('#demo')).toBeVisible();
  await expect(page.locator('#pricing-cards .plan')).toHaveCount(4);
  await expect(page.locator('#faq details')).toHaveCount(5);
  await waitPreview(page);
  await noHorizontalScroll(page);
  expect(errors).toEqual([]);
});

test('2. ライブデモ: テンプレ変更・タイトル入力でプレビューと URL が更新、コピーできる', async ({ page }) => {
  await page.goto('/');
  const first = await waitPreview(page);
  await page.selectOption('#f-template', 'paper');
  await page.fill('#f-title', '吾輩は猫である。名前はまだ無い。');
  await waitPreview(page, first);
  const w = await page.$eval('#preview', (i) => (i as HTMLImageElement).naturalWidth);
  expect(w).toBe(1200);
  const url = await page.textContent('#url-out');
  expect(url).toContain('template=paper');
  expect(decodeURIComponent(url!.replace(/\+/g, ' '))).toContain('吾輩は猫である');
  await page.click('[data-copy="url-out"]');
  await expect(page.locator('[data-copy="url-out"]')).toHaveText('コピーしました');
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe(url);
});

test('3. バグ回帰: 報告文言の組版結果で「10万円」が 1 行に入る', async ({ page }) => {
  await page.goto('/');
  const first = await waitPreview(page);
  await page.selectOption('#f-template', 'blog');
  await page.fill('#f-subtitle', '');
  await page.fill('#f-title', REPORTED);
  await waitPreview(page, first);
  const lines = await page.locator('#layout-lines li').allTextContents();
  expect(lines.join('')).toBe(REPORTED);
  expect(lines.some((l) => l.includes('10万円'))).toBe(true);
});

test('4. エラー表示: タイトルを空にするとメッセージが出て、画像は前のまま', async ({ page }) => {
  await page.goto('/');
  const before = await waitPreview(page);
  await page.fill('#f-title', '');
  await expect(page.locator('#preview-error')).toBeVisible();
  await expect(page.locator('#preview-error')).toContainText('title は必須です');
  expect(await page.$eval('#preview', (i) => (i as HTMLImageElement).src)).toBe(before);
});

test('9. キーボードだけで主要操作（Tab 移動・Enter・Esc）', async ({ page, isMobile }) => {
  test.skip(!!isMobile, 'キーボード操作はデスクトップで確認');
  await page.goto('/');
  await waitPreview(page);
  // 最初の Tab でスキップリンク → Enter でデモへ
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#demo$/);
  // フォームに Tab で入れる
  await page.focus('#f-template');
  await page.keyboard.press('Tab');
  await expect(page.locator('#f-title')).toBeFocused();
  // 料金表の事前登録を Enter で開き、Esc で閉じるとフォーカスが戻る
  const btn = page.locator('[data-waitlist="pro"]');
  await btn.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#waitlist-dialog')).toBeVisible();
  await expect(page.locator('#wl-email')).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(page.locator('#waitlist-dialog')).toBeHidden();
  await expect(btn).toBeFocused();
  // テンプレ一覧のカードは button で、Enter でデモに反映
  const card = page.locator('.tpl[data-template="news"]');
  await card.focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('#f-template')).toHaveValue('news');
});

test('2b. パレットの色見本を選ぶと URL とプレビューに反映', async ({ page }) => {
  await page.goto('/');
  const first = await waitPreview(page);
  await page.locator('.swatch', { hasText: 'yoru' }).click();
  await waitPreview(page, first);
  await expect(page.locator('#url-out')).toContainText('palette=yoru');
});
