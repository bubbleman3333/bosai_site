import { expect, test } from '@playwright/test';
import { fillRoster, open, ROSTER, tool } from './helpers.ts';

// スクリーンショットを docs/ に保存する（見た目の確認用。比較はしない）
test.use({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 });

test('スマホ幅のスクリーンショット', async ({ page }) => {
  test.setTimeout(90_000);
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await open(page);
  await page.screenshot({ path: 'docs/screenshot-top.png' });
  await page.getByRole('button', { name: '回す' }).click();
  await page.locator('.wheel-wrap').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-roulette.png' });
  await tool(page, '抽選');
  await fillRoster(page, ROSTER);
  await page.getByLabel('景品ごとに抽選する').check();
  await page.getByRole('button', { name: '抽選する' }).click();
  await page.getByRole('button', { name: '残りをまとめて発表' }).click();
  await page.locator('#stage-chusen-h').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-chusen.png' });
  await tool(page, 'チーム分け');
  await page.getByRole('button', { name: 'チームに分ける' }).click();
  await page.locator('#stage-team-h').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-team.png' });
  await tool(page, 'あみだくじ');
  await page.getByLabel('結果（1 行に 1 つ。任意）').fill('当たり\n掃除当番\n買い出し');
  await page.getByRole('button', { name: 'あみだくじを作る' }).click();
  await page.getByRole('button', { name: '佐藤のくじをたどる' }).click();
  await page.locator('#stage-amida-h').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-amida.png' });
  await tool(page, '席替え');
  await page.getByRole('button', { name: '席替えする' }).click();
  await page.locator('#stage-seat-h').scrollIntoViewIfNeeded();
  await page.screenshot({ path: 'docs/screenshot-seat.png' });
  await tool(page, 'ビンゴ');
  for (let i = 0; i < 8; i++) await page.getByRole('button', { name: '番号を引く' }).click();
  await page.screenshot({ path: 'docs/screenshot-bingo.png' });
  await page.getByRole('button', { name: '抽選の記録を保存' }).isVisible();
  await tool(page, 'ルーレット');
  await page.getByRole('button', { name: '回す' }).click();
  await page.getByRole('button', { name: '抽選の記録を保存' }).click();
  await expect(page.getByRole('dialog', { name: '抽選の記録' })).toBeVisible();
  await page.screenshot({ path: 'docs/screenshot-record.png' });
  await page.keyboard.press('Escape');
  // ダーク・全画面
  await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
  await page.getByRole('button', { name: /^⛶? ?全画面$/ }).click();
  await page.screenshot({ path: 'docs/screenshot-projector-dark.png' });
});

test.describe('パソコン幅', () => {
  test.use({ viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1 });
  test('パソコン幅のスクリーンショット', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await open(page);
    await page.getByRole('button', { name: '回す' }).click();
    await page.screenshot({ path: 'docs/screenshot-desktop.png' });
    await tool(page, 'チーム分け');
    await fillRoster(page, ROSTER);
    await page.getByRole('button', { name: 'チームに分ける' }).click();
    await page.emulateMedia({ colorScheme: 'dark', reducedMotion: 'reduce' });
    await page.screenshot({ path: 'docs/screenshot-desktop-dark.png' });
  });
});
