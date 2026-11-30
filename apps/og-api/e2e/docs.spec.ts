import { expect, test } from '@playwright/test';
import { collectErrors, noHorizontalScroll } from './helpers';

test('6. docs: パラメータ表・テンプレ表・プラン表が描画され、curl 例をコピーできる', async ({ page, request }) => {
  const errors = collectErrors(page);
  await page.goto('/docs');
  const tpl = (await (await request.get('/api/templates')).json()) as { templates: unknown[]; params: unknown[] };
  await expect(page.locator('#param-rows tr')).toHaveCount(tpl.params.length);
  await expect(page.locator('#template-rows tr')).toHaveCount(tpl.templates.length);
  await expect(page.locator('#plan-head th')).toHaveCount(6);
  await expect(page.locator('#plan-rows')).toContainText('¥2,980');
  const first = page.locator('.code-copy').first();
  await first.locator('button').click();
  await expect(first.locator('button')).toHaveText('コピーしました');
  const clip = await page.evaluate(() => navigator.clipboard.readText());
  expect(clip).toContain('curl');
  expect(clip).toContain(new URL(page.url()).origin);
  await noHorizontalScroll(page);
  expect(errors).toEqual([]);
});
