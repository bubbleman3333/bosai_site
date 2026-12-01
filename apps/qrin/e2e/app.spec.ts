import { expect, test } from '@playwright/test';
import { clickDownload, decodePng, expectVerifyOk, makeQrPng, openSection } from './helpers.ts';

test('履歴: 保存したものが残り、開く・ピン留め・削除・オフにできる', async ({ page }) => {
  await page.goto('./');
  await page.getByLabel('URL', { exact: true }).fill('https://example.com/one');
  await expectVerifyOk(page);
  await clickDownload(page, 'PNG を保存');
  await page.getByLabel('URL', { exact: true }).fill('https://example.com/two');
  await expectVerifyOk(page);
  await clickDownload(page, 'SVG を保存');
  await page.getByRole('tab', { name: /履歴/ }).click();
  const list = page.getByTestId('history-list').locator('li');
  await expect(list).toHaveCount(2);
  await expect(list.first()).toContainText('https://example.com/two');
  await expect(list.first().locator('img')).toBeVisible();
  // 検索
  await page.getByLabel('履歴を検索').fill('one');
  await expect(list).toHaveCount(1);
  await page.getByLabel('履歴を検索').fill('');
  // ピン留め → 一括削除しても残る
  await list.nth(1).getByRole('button', { name: 'ピン留め' }).click();
  page.once('dialog', (d) => d.accept());
  await page.getByRole('button', { name: 'ピン留め以外を削除' }).click();
  await expect(list).toHaveCount(1);
  await expect(list.first()).toContainText('one');
  // 再読み込みしても残る
  await page.reload();
  await page.getByRole('tab', { name: /履歴/ }).click();
  await expect(list).toHaveCount(1);
  // 開く
  await list.first().getByRole('button', { name: '開く' }).click();
  await expect(page.getByLabel('URL', { exact: true })).toHaveValue('https://example.com/one');
  // 履歴をオフ
  await page.getByRole('tab', { name: /履歴/ }).click();
  await page.getByLabel('保存・コピーした QR コードを履歴に残す').uncheck();
  await page.getByRole('tab', { name: '作る', exact: true }).click();
  await page.getByLabel('URL', { exact: true }).fill('https://example.com/three');
  await expectVerifyOk(page);
  await clickDownload(page, 'PNG を保存');
  await page.getByRole('tab', { name: /履歴/ }).click();
  await expect(list).toHaveCount(1);
  await list.first().getByRole('button', { name: /を削除/ }).click();
  await expect(page.getByText('まだ履歴はありません')).toBeVisible();
});

test('テンプレート: おすすめを適用・保存して別の QR に使う（再読み込み後も）', async ({ page }) => {
  await page.goto('./');
  await page.getByLabel('URL', { exact: true }).fill('https://example.com/tpl');
  const sec = await openSection(page, 'テンプレート');
  await sec.getByRole('button', { name: '店頭グリーン' }).click();
  await expectVerifyOk(page);
  await sec.getByLabel('テンプレートの名前').fill('お店用');
  await sec.getByRole('button', { name: '今のデザインを保存' }).click();
  await expect(sec.locator('.tpl-list li')).toHaveCount(1);
  await sec.getByRole('button', { name: 'すべて初期値に戻す' }).click();
  await page.reload();
  const sec2 = await openSection(page, 'テンプレート');
  await sec2.getByRole('button', { name: '適用' }).click();
  await openSection(page, '枠とラベル');
  await expect(page.getByLabel('下に入れる文字（ラベル）')).toHaveValue('スマホで読み取ってください');
  await expectVerifyOk(page);
  const { bytes } = await clickDownload(page, 'PNG を保存');
  expect(decodePng(bytes)).toBe('https://example.com/tpl');
  const sec3 = await openSection(page, 'テンプレート');
  await sec3.getByRole('button', { name: '「お店用」を削除' }).click();
  await expect(sec3.locator('.tpl-list li')).toHaveCount(0);
});

test('入力途中の内容は再読み込みしても残る', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('radio', { name: /Wi-Fi/ }).click();
  await page.getByLabel(/ネットワーク名/).fill('残る SSID');
  await page.waitForTimeout(500);
  await page.reload();
  await expect(page.getByRole('radio', { name: /Wi-Fi/ })).toHaveAttribute('aria-checked', 'true');
  await expect(page.getByLabel(/ネットワーク名/)).toHaveValue('残る SSID');
  // ランディングページは用途の種類で開く（入力内容は共通）
  await page.goto('./url/');
  await expect(page.getByRole('radio', { name: /URL/ })).toHaveAttribute('aria-checked', 'true');
});

test('ダークモードの切り替えと保存', async ({ page }) => {
  await page.goto('./');
  const btn = page.getByRole('button', { name: /表示テーマ/ });
  await expect(btn).toHaveAccessibleName(/自動/);
  await btn.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
  await btn.click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
  expect(bg).toBe('rgb(17, 22, 18)');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByRole('button', { name: /表示テーマ/ }).click();
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', /./);
});

test('キーボード操作: タブの矢印キー・Alt+数字・Ctrl+S・? でショートカット一覧', async ({ page }) => {
  await page.goto('./');
  await page.getByRole('tab', { name: '作る', exact: true }).focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.getByRole('tab', { name: '読み取る' })).toBeFocused();
  await expect(page.getByRole('tab', { name: '読み取る' })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('End');
  await expect(page.getByRole('tab', { name: /履歴/ })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Alt+3');
  await expect(page.getByRole('tab', { name: 'まとめて作る' })).toHaveAttribute('aria-selected', 'true');
  await page.keyboard.press('Alt+1');
  await page.getByLabel('URL', { exact: true }).fill('https://example.com/key');
  await expectVerifyOk(page);
  const [d] = await Promise.all([page.waitForEvent('download'), page.keyboard.press('Control+s')]);
  expect(d.suggestedFilename()).toMatch(/\.png$/);
  await page.locator('body').click({ position: { x: 5, y: 5 } });
  await page.keyboard.press('?');
  await expect(page.getByRole('dialog', { name: 'キーボードショートカット' })).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  // 種類はボタンを Tab で移動して Enter で選べる
  await page.getByRole('radio', { name: /テキスト/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('radio', { name: /テキスト/ })).toHaveAttribute('aria-checked', 'true');
});

test('入力内容や画像を外部に送信しない（作成・読み取り・一括・保存のあいだ外部通信 0 件、広告枠なし）', async ({ page }) => {
  const external: string[] = [];
  const nonGet: string[] = [];
  page.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith('http://localhost') && !u.startsWith('data:') && !u.startsWith('blob:')) external.push(u);
    if (r.method() !== 'GET') nonGet.push(u);
  });
  await page.goto('./');
  await page.getByRole('radio', { name: /Wi-Fi/ }).click();
  await page.getByLabel(/ネットワーク名/).fill('秘密のネットワーク');
  await page.getByLabel('パスワード').fill('secret-password');
  const sec = await openSection(page, 'ロゴ・アイコン');
  await sec.getByText('Wi-Fiのアイコン').click({ force: true });
  await expectVerifyOk(page);
  await clickDownload(page, 'PNG を保存');
  await clickDownload(page, 'SVG を保存');
  await page.getByText('A4 の PDF にまとめて印刷').click();
  await clickDownload(page, /PDF を保存/);
  await page.getByRole('tab', { name: '読み取る' }).click();
  await page.getByTestId('read-file').setInputFiles({ name: 'x.png', mimeType: 'image/png', buffer: makeQrPng('https://example.com/secret') });
  await expect(page.getByTestId('result')).toHaveCount(1);
  await page.getByRole('tab', { name: 'まとめて作る' }).click();
  await page.getByRole('button', { name: 'サンプルを入れる' }).click();
  await clickDownload(page, 'ZIP で保存');
  await page.getByRole('tab', { name: /履歴/ }).click();
  await page.waitForTimeout(300);
  expect(external).toEqual([]);
  expect(nonGet).toEqual([]);
  await expect(page.locator('.ad-slot')).toHaveCount(0);
});
