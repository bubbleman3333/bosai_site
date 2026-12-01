import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { fillSlots, open, pick, tab } from './helpers.ts';
import { SAMPLE_TEXT } from '../src/lib/check.ts';

async function check(page: Page, label: string) {
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  expect(r.violations.map((v) => `${label}: ${v.id} ${v.nodes.map((n) => n.target.join(' ')).join(', ')}`)).toEqual([]);
}

for (const scheme of ['light', 'dark'] as const) {
  test(`axe（${scheme}）: 全タブ・チェック結果・メール・編集・言葉・保存・設定・ランディング・規約`, async ({ page }) => {
    test.setTimeout(150_000);
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: 'reduce' });
    await open(page);
    await page.getByTestId('jisho-q').fill('いう');
    await page.getByRole('button', { name: '言うをお気に入りに入れる' }).click();
    await check(page, '辞書');
    await pick(page, '分類', '間違い');
    await check(page, '辞書（間違い）');
    await tab(page, '文章チェック');
    await page.getByTestId('check-input').fill(SAMPLE_TEXT);
    await check(page, 'チェック結果');
    await tab(page, 'メール文例');
    await fillSlots(page, { aiteName: '田中', jibunName: '山田' });
    await check(page, 'メール（未入力あり）');
    await page.getByTestId('mail-edit').click();
    await page.getByTestId('mail-editor').fill('了解しました。資料を拝見させていただきました。');
    await check(page, 'メールの編集');
    await tab(page, 'クッション言葉・挨拶');
    await check(page, 'クッション言葉');
    await pick(page, '種類', '時候の挨拶');
    await check(page, '時候の挨拶');
    await tab(page, 'お気に入り・保存');
    await check(page, '保存');
    await page.getByRole('button', { name: /設定/ }).click();
    await check(page, '設定ダイアログ');
    await page.keyboard.press('Escape');
    for (const p of ['nijuu-keigo/', 'jikou-aisatsu/', 'owabi-mail/', 'terms/', 'privacy/']) {
      await page.goto(p);
      await page.locator('#about, main').first().waitFor();
      await check(page, p);
    }
  });
}
