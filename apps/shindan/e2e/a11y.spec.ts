import AxeBuilder from '@axe-core/playwright';
import type { Page } from '@playwright/test';
import { test, expect, answerAll, plan } from './helpers';

async function axe(page: Page) {
  await page.evaluate(() => document.fonts.ready);
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa']).analyze();
  const summary = r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(' ')).slice(0, 3).join(' | ')}`);
  expect(summary).toEqual([]);
}

test.describe('アクセシビリティ（axe: wcag2a・wcag2aa）', () => {
  test('トップ', async ({ page }) => {
    await page.goto('/');
    await axe(page);
  });

  test('質問 1', async ({ page }) => {
    await page.goto('/?seed=1');
    await page.getByRole('button', { name: '診断スタート' }).first().click();
    await expect(page.locator('.q-no')).toHaveText('Q1');
    await axe(page);
  });

  test('本人結果', async ({ page }) => {
    await answerAll(page, plan('buy', 'dig'));
    await expect(page.getByRole('button', { name: '画像をダウンロード' })).toBeEnabled();
    await axe(page);
  });

  test('図鑑', async ({ page }) => {
    await page.goto('/types/');
    await axe(page);
  });

  test('相性', async ({ page }) => {
    await page.goto('/pair/go-say_buy-dig/');
    await expect(page.getByRole('button', { name: '画像をダウンロード' })).toBeEnabled();
    await axe(page);
  });

  test('規約', async ({ page }) => {
    await page.goto('/terms/');
    await axe(page);
  });

  test('プライバシーポリシー・運営者情報', async ({ page }) => {
    await page.goto('/privacy/');
    await axe(page);
    await page.goto('/about/');
    await axe(page);
  });

  test('英語版トップ・タイプページ', async ({ page }) => {
    await page.goto('/en/');
    await axe(page);
    await page.goto('/en/t/dig-say/');
    await axe(page);
  });

  test('タイプページ', async ({ page }) => {
    await page.goto('/t/go-say/');
    await axe(page);
  });
});
