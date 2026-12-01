import { test } from '@playwright/test';
import { openTab } from './helpers.ts';

// スマホ幅とデスクトップの両方を docs/ に保存する（人物の写真は使わず、図形で描いたイラストで）
const sizes = [
  { name: 'mobile', width: 390, height: 844, scale: 2 },
  { name: 'desktop', width: 1280, height: 900, scale: 1 },
];

for (const s of sizes) {
  test(`スクリーンショット（${s.name}）`, async ({ browser }) => {
    test.setTimeout(60_000);
    const ctx = await browser.newContext({ viewport: { width: s.width, height: s.height }, deviceScaleFactor: s.scale, locale: 'ja-JP' });
    const page = await ctx.newPage();
    await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
    const hideToast = () => page.addStyleTag({ content: '.toast-wrap{display:none!important}' });
    await page.goto('./');
    await hideToast();
    await page.screenshot({ path: `docs/${s.name}-top.png` });
    await page.getByRole('button', { name: /サンプル/ }).click();
    await openTab(page, '位置');
    await page.getByTestId('zoom').fill('150');
    await page.waitForTimeout(300);
    if (s.name === 'mobile') await page.locator('.toolbar').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `docs/${s.name}-editor.png` });
    await openTab(page, '背景');
    await page.getByRole('button', { name: '背景を自動で選ぶ' }).click();
    await page.waitForTimeout(400);
    if (s.name === 'mobile') await page.locator('.toolbar').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `docs/${s.name}-background.png` });
    await openTab(page, '印刷・保存');
    await page.waitForTimeout(500);
    if (s.name === 'mobile') await page.locator('.print-panel').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `docs/${s.name}-print.png` });
    await page.getByLabel('画面の色').selectOption('dark');
    await page.waitForTimeout(300);
    if (s.name === 'mobile') await page.locator('.print-panel').scrollIntoViewIfNeeded();
    await page.screenshot({ path: `docs/${s.name}-dark.png` });
    await ctx.close();
  });
}
