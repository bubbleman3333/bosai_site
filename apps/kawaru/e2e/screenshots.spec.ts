import { expect, test } from '@playwright/test';
import { input, pick } from './helpers.ts';

// README 用のスクリーンショット（docs/）
test.use({ deviceScaleFactor: 2 });

test('スクリーンショット', async ({ page }) => {
  test.setTimeout(90_000);
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto('zenkaku-hankaku/');
  await page.getByRole('button', { name: '例を入れる' }).click();
  await page.locator('.tool').screenshot({ path: 'docs/screenshot-top.png' });

  await page.goto('./');
  await input(page).fill('ＴＥＬ：０３－１２３４－５６７８\n\u3000山田\u3000太郎\u3000\n\nｶﾀｶﾅ\nＴＥＬ：０３－１２３４－５６７８');
  await page.getByLabel('組み合わせる（レシピ）').check();
  await page.getByTestId('step').getByRole('button', { name: /はずす/ }).click();
  await pick(page, '変換', 'zenkaku');
  await pick(page, '変換', 'hankaku');
  await page.getByTestId('step').nth(1).getByLabel('カタカナ').uncheck();
  await pick(page, '整形', 'spaces');
  await page.getByTestId('step').nth(2).getByLabel('どこを').selectOption('edges');
  await pick(page, '整形', 'empty-lines');
  await pick(page, '整形', 'dedupe');
  await page.getByTestId('step').first().getByRole('button', { name: /はずす/ }).click();
  await page.getByRole('button', { name: '差分' }).click();
  await expect(page.getByTestId('toast')).toBeEmpty({ timeout: 8000 });
  await page.locator('.tool').screenshot({ path: 'docs/screenshot-recipe-diff.png' });

  await page.goto('ikkatsu-chikan/');
  await page.getByRole('button', { name: '例を入れる' }).click();
  await page.locator('.panel-tools').screenshot({ path: 'docs/screenshot-replace.png' });

  await page.goto('mojibake/');
  await page.getByRole('button', { name: '例を入れる' }).click();
  await page.locator('.tool').screenshot({ path: 'docs/screenshot-mojibake.png' });

  await page.emulateMedia({ colorScheme: 'dark' });
  await page.goto('romaji-henkan/');
  await page.getByRole('button', { name: '例を入れる' }).click();
  await page.screenshot({ path: 'docs/screenshot-dark.png' });

  await page.emulateMedia({ colorScheme: 'light' });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('kaigyou-sakujo/');
  await page.getByRole('button', { name: '例を入れる' }).click();
  await page.screenshot({ path: 'docs/screenshot-mobile.png', fullPage: false });
});
