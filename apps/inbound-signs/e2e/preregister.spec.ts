import { expect, test } from '@playwright/test';
import { collectExternal, gotoFresh } from './helpers';

test('料金と事前登録（決済なし・送信なし）', async ({ page }) => {
  const external = collectExternal(page);
  const posts: string[] = [];
  page.on('request', (r) => r.method() !== 'GET' && posts.push(r.url()));
  await gotoFresh(page, '#/signs');
  await expect(page.locator('.pricing')).toContainText('980');
  await expect(page.locator('.pricing')).toContainText('1,980');
  await expect(page.locator('button[data-plan=light]')).toHaveText('事前登録する（決済はありません）');
  await page.locator('button[data-plan=light]').click();
  const dlg = page.getByRole('dialog');
  await expect(dlg).toContainText('料金は発生しません');
  await expect(dlg).toContainText('準備中');
  await dlg.getByRole('button', { name: '閉じる' }).click();
  await expect(dlg).toBeHidden();
  expect(external).toEqual([]);
  expect(posts).toEqual([]);
});
