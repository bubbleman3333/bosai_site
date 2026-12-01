import { test } from '@playwright/test';
import { addSample } from './helpers.ts';

// README 用のスクリーンショット（docs/）。見た目の確認も兼ねる
test('スクリーンショット', async ({ browser }) => {
  test.setTimeout(120_000);
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 900 }, deviceScaleFactor: 1 });
  const page = await ctx.newPage();
  await page.goto('./');
  await addSample(page);
  await page.getByRole('button', { name: /^山田 太郎.* を編集$/ }).click();
  await page.waitForTimeout(3200);
  await page.screenshot({ path: 'docs/screenshot-list.png' });
  await page.getByRole('tab', { name: '宛名ラベル' }).click();
  await page.screenshot({ path: 'docs/screenshot-label.png' });
  await page.getByRole('tab', { name: '封筒・はがき' }).click();
  await page.getByTestId('env').selectOption('hagaki');
  await page.screenshot({ path: 'docs/screenshot-hagaki.png' });
  await page.getByTestId('env').selectOption('naga3');
  await page.screenshot({ path: 'docs/screenshot-envelope.png' });
  await page.getByRole('tab', { name: '名刺' }).click();
  const T = (n: string) => page.getByRole('textbox', { name: n, exact: true });
  await T('氏名').fill('小林 健一');
  await T('ふりがな・ローマ字').fill('Kenichi Kobayashi');
  await T('会社名・屋号').fill('株式会社あおぞらデザイン');
  await T('部署').fill('制作部');
  await T('役職・肩書き').fill('ディレクター');
  await T('郵便番号').fill('150-0001');
  await T('住所').fill('東京都渋谷区神宮前5-6-7');
  await T('電話').fill('03-0000-0000');
  await T('メール').fill('info@example.com');
  await page.getByRole('radio', { name: '連絡先（vCard）' }).check();
  await page.getByTestId('card-template').selectOption('band');
  await page.screenshot({ path: 'docs/screenshot-card.png' });
  await page.emulateMedia({ colorScheme: 'dark' });
  await page.getByRole('tab', { name: '宛名ラベル' }).click();
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.screenshot({ path: 'docs/screenshot-dark.png' });
  await ctx.close();

  const m = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true });
  const mp = await m.newPage();
  await mp.goto('jushoroku/');
  await addSample(mp);
  await mp.getByRole('button', { name: /^伊藤 誠.* を編集$/ }).click();
  await mp.waitForTimeout(3200);
  await mp.screenshot({ path: 'docs/screenshot-mobile.png' });
  await m.close();
});
