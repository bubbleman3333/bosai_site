import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { expectVerifyOk, makeQrPng, openSection } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 作る・デザイン各項目・読み取り結果・一括・履歴・ダイアログ・ランディング・規約`, async ({ page }) => {
    test.setTimeout(90_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await page.goto('./');
    await check(page, 'トップ（空）');
    await page.getByLabel('URL', { exact: true }).fill('http://example.com');
    await expectVerifyOk(page);
    await page.getByLabel('前景（ドット）（16 進数）').fill('#cccccc');
    await check(page, '作る（警告あり）');
    for (const s of ['形', 'ロゴ・アイコン', '枠とラベル', '余白・誤り訂正', 'テンプレート']) {
      await openSection(page, s);
      if (s === 'ロゴ・アイコン') await page.getByText('地図のアイコン').click({ force: true });
      if (s === '枠とラベル') await page.getByRole('button', { name: 'SCAN ME' }).click();
      await check(page, s);
    }
    await page.getByText('A4 の PDF にまとめて印刷').click();
    await page.getByLabel('画像の大きさ').selectOption('print');
    await check(page, '保存');
    for (const k of ['Wi-Fi', '連絡先', 'SNS', 'メール', '電話', 'SMS', '地図', '予定', 'テキスト']) {
      await page.getByRole('radio', { name: new RegExp(k) }).click();
      await check(page, k);
    }
    await page.getByRole('tab', { name: '読み取る' }).click();
    await page.getByTestId('read-file').setInputFiles([
      { name: 'a.png', mimeType: 'image/png', buffer: makeQrPng('https://xn--pple-43d.com/') },
      { name: 'b.png', mimeType: 'image/png', buffer: makeQrPng('WIFI:T:WPA;S:Guest;P:pass;;') },
      { name: 'c.png', mimeType: 'image/png', buffer: makeQrPng('BEGIN:VCARD\nVERSION:3.0\nFN:山田 太郎\nTEL:0312345678\nEND:VCARD') },
    ]);
    await expect(page.getByTestId('result')).toHaveCount(3);
    await check(page, '読み取り結果');
    await page.getByRole('tab', { name: 'まとめて作る' }).click();
    await page.getByRole('button', { name: 'サンプルを入れる' }).click();
    await expect(page.locator('.thumbs img')).toHaveCount(4);
    await check(page, '一括');
    await page.getByRole('tab', { name: /履歴/ }).click();
    await check(page, '履歴（空）');
    await page.keyboard.press('Alt+1');
    await page.getByRole('button', { name: 'キーボードショートカット' }).click();
    await expect(page.getByRole('dialog')).toBeVisible();
    await check(page, 'ショートカット');
    await page.keyboard.press('Escape');
    for (const path of ['wifi/', 'yomitori/', 'ikkatsu/', 'terms/', 'privacy/']) {
      await page.goto(`./${path}`);
      await check(page, path);
    }
  });
}
