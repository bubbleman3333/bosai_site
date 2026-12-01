import { expect, test } from '@playwright/test';
import { big, field, fill } from './helpers.ts';

test('前回の入力: 素の URL で開き直しても続きから。リセットすると既定に戻る', async ({ page }) => {
  await page.goto('./');
  await fill(page, '税抜の金額', '980');
  await expect(big(page)).toHaveText('1,078円');
  await page.goto('./');
  await expect(page).not.toHaveURL(/\?/);
  await expect(field(page, '税抜の金額')).toHaveValue('980');
  await expect(big(page)).toHaveText('1,078円');
  await page.getByRole('button', { name: /リセット/ }).click();
  await expect(field(page, '税抜の金額')).not.toHaveValue('980');
  await expect.poll(() => page.evaluate(() => localStorage.getItem('sanyo:v1:inputs'))).not.toContain('980');
  await page.goto('./');
  await expect(field(page, '税抜の金額')).not.toHaveValue('980');
});
