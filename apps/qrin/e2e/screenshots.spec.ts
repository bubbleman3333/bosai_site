import { expect, test, type Page } from '@playwright/test';
import { expectVerifyOk, makeQrPng, openSection } from './helpers.ts';

// スマホ幅とデスクトップの両方を docs/ に保存する（mobile プロジェクトでだけ実行し、viewport はここで変える）
const sizes = [
  { name: 'mobile', width: 390, height: 844, scale: 2 },
  { name: 'desktop', width: 1280, height: 900, scale: 1 },
];

async function designed(page: Page) {
  await page.goto('./wifi/');
  await page.getByLabel(/ネットワーク名/).fill('Cafe-Guest');
  await page.getByLabel('パスワード').fill('welcome2026');
  const tpl = await openSection(page, 'テンプレート');
  await tpl.getByRole('button', { name: '店頭グリーン' }).click();
  await openSection(page, '枠とラベル');
  await page.getByLabel('下に入れる文字（ラベル）').fill('Wi-Fi はこちら');
  await openSection(page, 'ロゴ・アイコン');
  await page.getByText('Wi-Fiのアイコン').click({ force: true });
  await expectVerifyOk(page);
}

for (const s of sizes) {
  test(`スクリーンショット（${s.name}）`, async ({ browser }) => {
    test.setTimeout(60_000);
    const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: s.scale, locale: 'ja-JP' });
    const page = await ctx.newPage();
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
    await designed(page);
    if (s.name === 'mobile') await page.locator('.preview').scrollIntoViewIfNeeded();
    else await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({ path: `docs/${s.name}-create.png` });

    await page.getByRole('tab', { name: '読み取る' }).click();
    await page.getByTestId('read-file').setInputFiles([
      { name: 'menu.png', mimeType: 'image/png', buffer: makeQrPng('https://bit.ly/3abcde') },
      { name: 'wifi.png', mimeType: 'image/png', buffer: makeQrPng('WIFI:T:WPA;S:Cafe-Guest;P:welcome2026;;') },
    ]);
    await expect(page.getByTestId('result')).toHaveCount(2);
    await page.locator('.toast-wrap').evaluate((e) => ((e as HTMLElement).style.display = 'none'));
    if (s.name === 'mobile') await page.locator('.results').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `docs/${s.name}-read.png` });

    await page.getByRole('tab', { name: 'まとめて作る' }).click();
    await page.getByRole('button', { name: 'サンプルを入れる' }).click();
    await expect(page.locator('.thumbs img')).toHaveCount(4);
    await page.screenshot({ path: `docs/${s.name}-batch.png` });

    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await page.getByRole('tab', { name: '作る', exact: true }).click();
    const shape = await openSection(page, '形');
    await shape.getByRole('group', { name: 'ドットの形' }).getByText('丸', { exact: true }).click();
    await shape.getByRole('group', { name: '角の外枠' }).getByText('葉っぱ').click();
    await expectVerifyOk(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    if (s.name === 'mobile') await page.locator('.preview').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `docs/${s.name}-dark.png` });
    await ctx.close();
  });
}
