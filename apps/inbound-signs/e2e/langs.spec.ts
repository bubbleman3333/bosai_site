import { expect, test } from '@playwright/test';
import { gotoFresh, makeSampleMenu } from './helpers';

test('閲覧ページで 7 言語を切り替えられる（タイ語・ベトナム語を含む）', async ({ page, context }) => {
  const href = await makeSampleMenu(page);
  const v = await context.newPage();
  await v.goto(href);
  await expect(v.locator('.v-langs button')).toHaveCount(7);
  await v.locator('[data-lang=th]').click();
  await expect(v.locator('.v-disclaimer p')).toContainText('ร้าน');
  expect(await v.evaluate(() => document.documentElement.lang)).toBe('th');
  await v.locator('[data-lang=vi]').click();
  await expect(v.locator('.v-item').nth(1).locator('.v-chip').first()).toContainText('Tôm');
  expect(await v.evaluate(() => document.documentElement.lang)).toBe('vi');
});

test('掲示物でタイ語・ベトナム語を選ぶと追加の注意が出て、枠内に収まる。言語は最大 5 つ', async ({ page }) => {
  await gotoFresh(page, '#/signs');
  await expect(page.getByTestId('extra-lang-note')).toHaveCount(0);
  await page.locator('input[data-lang=zh-Hant]').uncheck();
  await page.locator('input[data-lang=th]').check();
  await page.locator('input[data-lang=vi]').check();
  await expect(page.getByTestId('extra-lang-note')).toContainText('タイ語・ベトナム語');
  // 5 言語選択済みなので 6 つ目は選べない
  await expect(page.locator('input[data-lang=zh-Hant]')).toBeDisabled();
  const ids = await page.locator('[data-sign-id]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.signId!));
  const bad: string[] = [];
  for (const id of ids) {
    await page.locator(`[data-sign-id="${id}"]`).click();
    await expect(page.locator('.print-draft .sign-line')).toHaveCount(6);
    bad.push(
      ...(await page.$$eval('.print-draft .sign-line', (ls) =>
        ls
          .filter((l) => {
            const el = l as HTMLElement;
            return el.scrollHeight > el.clientHeight + 1 || [...el.querySelectorAll<HTMLElement>('.sign-title')].some((t) => t.scrollWidth > t.clientWidth + 1);
          })
          .map((l) => (l as HTMLElement).lang),
      )).map((l) => `${id}:${l}`),
    );
  }
  expect(bad).toEqual([]);
  await expect(page.locator('.print-draft .sign-line[lang=th] .sign-title')).toBeVisible();
});
