import { expect, test } from '@playwright/test';
import { current, open, setColor, tab } from './helpers.ts';

test('共有 URL: 色・パレット・タブ・文字色と背景色が別の端末で開ける。# は読み込み後に消える', async ({ page, browser }) => {
  await open(page);
  await setColor(page, '#d7003a');
  await tab(page, 'コントラスト');
  await page.getByLabel('文字色', { exact: true }).fill('#ffffff');
  await page.getByLabel('背景色', { exact: true }).fill('#165e83');
  await page.getByRole('button', { name: '共有 URL' }).click();
  const url = await page.getByRole('textbox', { name: '共有 URL' }).inputValue();
  expect(url).toContain('#c=d7003a');
  expect(url).toContain('t=contrast');

  const ctx = await browser.newContext();
  const p2 = await ctx.newPage();
  await p2.goto(url);
  await expect(p2.locator('#app')).toHaveAttribute('data-mounted', '');
  await expect(current(p2)).toHaveText('#d7003a');
  await expect(p2.getByRole('tab', { name: 'コントラスト' })).toHaveAttribute('aria-selected', 'true');
  await expect(p2.getByLabel('文字色', { exact: true })).toHaveValue('#ffffff');
  await expect(p2.getByLabel('背景色', { exact: true })).toHaveValue('#165e83');
  await expect(p2.locator('.toast')).toContainText('共有された');
  await expect.poll(() => p2.evaluate(() => location.hash)).toBe('');
  await ctx.close();
});

test('壊れた共有 URL は無視して普通に開く', async ({ page }) => {
  await page.goto('./#c=zzzz&t=nope');
  await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
  await expect(current(page)).toHaveText('#165e83');
});

test('和色のページを開くと、その色がいまの色になる', async ({ page }) => {
  await open(page, 'wairo/yamabukiiro/');
  await expect(current(page)).toHaveText('#f8b500');
  await expect(page.getByRole('tab', { name: '変換' })).toHaveAttribute('aria-selected', 'true');
});
