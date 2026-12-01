import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { open, tool } from './helpers.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 全ツール・エラー・ダイアログ・履歴・ランディング・規約`, async ({ page }) => {
    test.setTimeout(120_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await open(page);
    await check(page, 'パスワード');
    await page.getByLabel(/生成履歴を保存する/).check();
    await page.getByLabel('伏せ字で表示').check();
    await page.getByRole('button', { name: '1 番目のパスワードをコピー' }).click();
    await check(page, 'パスワード（伏せ字・履歴）');
    await page.getByLabel('記号', { exact: true }).uncheck();
    await page.getByLabel('数字（0〜9）').uncheck();
    await page.getByLabel('英大文字（A〜Z）').uncheck();
    await page.getByLabel('英小文字（a〜z）').uncheck();
    await check(page, 'パスワード（エラー）');
    await page.getByLabel('英小文字（a〜z）').check();
    for (const t of ['パスフレーズ', 'PIN', 'UUID・ULID', 'ランダム文字列']) {
      await tool(page, t);
      await check(page, t);
    }
    await tool(page, '強度チェック');
    await page.getByLabel('調べるパスワード').fill('qwerty1990');
    await check(page, '強度チェック');
    await tool(page, 'ハッシュ');
    await page.getByLabel('ハッシュを計算する文字列（UTF-8）').fill('abc');
    await page.getByLabel(/照合する値/).fill('nope');
    await check(page, 'ハッシュ');
    await tool(page, 'ファイル');
    await page.locator('#fh-file').setInputFiles({ name: 'a.txt', mimeType: 'text/plain', buffer: Buffer.from('abc') });
    await expect(page.getByTestId('digest-SHA-256')).not.toHaveText('…');
    await check(page, 'ファイル');
    await tool(page, 'HMAC');
    await check(page, 'HMAC');
    await tool(page, 'Base64');
    await page.getByRole('radio', { name: /デコード/ }).click();
    await page.getByLabel('Base64 の文字列').fill('***');
    await check(page, 'Base64（エラー）');
    await tool(page, 'パスワード');
    await page.getByRole('button', { name: '印刷用カード' }).click();
    await check(page, '印刷用カード');
    await page.keyboard.press('Escape');
    await page.getByRole('button', { name: 'キー操作' }).click();
    await check(page, 'キーボード操作');
    await page.keyboard.press('Escape');
    await page.goto('hash-file/');
    await check(page, 'ランディング');
    await page.goto('terms/');
    await check(page, '利用規約');
    await page.goto('privacy/');
    await check(page, 'プライバシー');
  });
}
