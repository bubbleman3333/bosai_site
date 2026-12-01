import { expect, test } from '@playwright/test';
import { big, open, setDate } from './helpers.ts';

test('前回の入力: 素の URL で開き直しても続きから。リセットすると既定に戻る', async ({ page }) => {
  await open(page);
  await expect(big(page)).toHaveText('あと30日');
  await setDate(page, '終了日', '2027/3/31');
  await expect(big(page)).toHaveText('あと120日');
  await open(page, './');
  await expect(page).not.toHaveURL(/\?/);
  await expect(big(page)).toHaveText('あと120日');
  // URL の条件が最優先
  await open(page, './?t=nissu&b=2027-01-01');
  await expect(big(page)).toHaveText('あと31日');
  await open(page, './');
  await page.getByRole('button', { name: /リセット/ }).click();
  await expect(big(page)).toHaveText('あと30日');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('hizuke:v1:inputs'))).not.toContain('nissu');
  await open(page, './');
  await expect(big(page)).toHaveText('あと30日');
});
