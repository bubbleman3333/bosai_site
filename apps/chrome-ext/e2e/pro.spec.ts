import { test, expect, fillBase, setPro, shotsDir, extensionPath } from './fixtures';
import { readFile } from 'node:fs/promises';
import path from 'node:path';

test.describe('pro / waitlist', () => {
  test('free: compare, reverse, csv are locked; upgrade opens #pro and registers (criteria 8, 9)', async ({ context, openPopup }) => {
    const requests: string[] = [];
    context.on('request', (r) => {
      if (!r.url().startsWith('chrome-extension://')) requests.push(r.url());
    });
    const page = await openPopup();
    await fillBase(page);

    await page.getByTestId('mode-compare').click();
    await expect(page.getByTestId('lock-compare')).toBeVisible();
    await expect(page.getByTestId('lock-compare')).toContainText('Pro 機能');
    // 実際の計算結果（¥2,640 など）は出ていない
    await expect(page.getByText('¥2,640')).toHaveCount(0);
    await page.screenshot({ path: `${shotsDir}/popup-compare-locked.png` });

    await page.getByTestId('mode-reverse').click();
    await expect(page.getByTestId('lock-reverse')).toBeVisible();
    await page.getByTestId('mode-calc').click();
    await expect(page.getByTestId('lock-csv')).toBeVisible();
    await expect(page.getByTestId('csv-export')).toHaveCount(0);

    await page.getByTestId('mode-compare').click();
    const [opt] = await Promise.all([context.waitForEvent('page'), page.getByTestId('upgrade-compare').click()]);
    await opt.waitForLoadState();
    expect(opt.url()).toMatch(/options\.html\?source=compare#pro$/);
    await expect(opt.locator('#pro')).toBeInViewport();

    await opt.getByTestId('waitlist-email').fill('seller@example.com');
    await opt.getByTestId('waitlist-submit').click();
    await expect(opt.getByTestId('waitlist-done')).toContainText('登録済み');
    await opt.screenshot({ path: `${shotsDir}/options-waitlist-done.png` });
    await opt.reload();
    await expect(opt.getByTestId('waitlist-done')).toContainText('seller@example.com');

    const sw = context.serviceWorkers()[0];
    const stored = await sw.evaluate(() => chrome.storage.local.get('waitlist'));
    expect(stored.waitlist).toMatchObject({ email: 'seller@example.com', source: 'compare' });
    expect(requests).toEqual([]);
  });

  test('pro: compare, reverse, csv and unlimited history (criterion 10)', async ({ openOptions, openPopup }) => {
    const opt = await openOptions();
    await setPro(opt, true);

    const page = await openPopup();
    await expect(page.getByTestId('pro-badge')).toBeVisible();
    await fillBase(page);

    // 11 件以上保存できる
    for (let i = 1; i <= 11; i++) {
      await page.getByTestId('memo-input').fill(`pro item ${i}`);
      await page.getByTestId('save').click();
      await expect(page.getByTestId('history-row').first()).toContainText(`pro item ${i}`);
    }
    await expect(page.getByTestId('history-row')).toHaveCount(11);
    await expect(page.getByTestId('history-limit')).toHaveCount(0);

    // CSV
    const [download] = await Promise.all([page.waitForEvent('download'), page.getByTestId('csv-export').click()]);
    expect(download.suggestedFilename()).toMatch(/^tedori-history-\d{8}\.csv$/);
    const csv = await readFile(await download.path(), 'utf8');
    expect(csv.startsWith('﻿保存日時')).toBe(true);
    expect(csv).toContain('pro item 11');

    // 比較
    await page.getByTestId('mode-compare').click();
    await expect(page.getByTestId('compare-row')).toHaveCount(3);
    await expect(page.getByTestId('best-badge')).toHaveCount(1);
    await expect(page.getByTestId('compare-row').filter({ has: page.getByTestId('best-badge') })).toContainText('Yahoo!フリマ');
    await expect(page.getByTestId('compare-row').filter({ hasText: 'Yahoo!フリマ' })).toContainText('¥2,640');
    await page.screenshot({ path: `${shotsDir}/popup-compare-pro.png` });

    // 逆算
    await page.getByTestId('mode-reverse').click();
    await page.getByTestId('target-input').fill('1000');
    await expect(page.getByTestId('reverse-row')).toHaveCount(3);
    // メルカリ 10%: 必要な手取り 2,210 円 → 2,455 円（手数料 245）が最小
    await expect(page.getByTestId('reverse-row').filter({ hasText: 'メルカリ' })).toContainText('¥2,455 以上');
    await page.screenshot({ path: `${shotsDir}/popup-reverse-pro.png` });
  });

  test('manifest has only storage and contextMenus', async () => {
    const manifest = JSON.parse(await readFile(path.join(extensionPath, 'manifest.json'), 'utf8'));
    expect(manifest.manifest_version).toBe(3);
    expect([...manifest.permissions].sort()).toEqual(['contextMenus', 'storage']);
    expect(manifest.host_permissions).toBeUndefined();
    expect(manifest.content_scripts).toBeUndefined();
    expect(manifest.optional_permissions).toBeUndefined();
  });
});
