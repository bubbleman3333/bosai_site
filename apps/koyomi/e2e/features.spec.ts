import { readFileSync } from 'node:fs';
import { expect, test } from '@playwright/test';
import { addEvent, labelOf, layout, open, pick, printSheets, tab, watchExternal } from './helpers.ts';

test.describe('予定・保存・書き出し', () => {
  test('予定を入れると印刷に出る（第 2・第 4 水曜・毎週・1 回だけ・祝日を除く）', async ({ page }) => {
    await open(page);
    await layout(page, '月間');
    await tab(page, '予定');
    await addEvent(page, { title: '資源ごみ', kind: 'nth', nths: ['第2', '第4'], nthDay: '水' });
    await addEvent(page, { title: '燃えるごみ', kind: 'weekly', weekdays: ['月', '木'], skipHolidays: true });
    await addEvent(page, { title: '参観日', kind: 'once', date: '2027-01-22' });
    await expect(page.getByTestId('ev-list').locator('li')).toHaveCount(3);
    await expect(page.getByTestId('ev-list')).toContainText('毎月 第2・第4 水曜');
    await expect(page.getByRole('tab', { name: /予定/ }).locator('.badge')).toHaveText('3');
    const sheet = (await printSheets(page)).first();
    const cell = (d: string) => sheet.locator(`.d[data-date="${d}"]`);
    await expect(cell('2027-01-13')).toContainText('資源ごみ');
    await expect(cell('2027-01-27')).toContainText('資源ごみ');
    await expect(cell('2027-01-20')).not.toContainText('資源ごみ');
    await expect(cell('2027-01-04')).toContainText('燃えるごみ');
    // 1/11 は成人の日（祝日を除く）
    await expect(cell('2027-01-11')).toContainText('成人の日');
    await expect(cell('2027-01-11')).not.toContainText('燃えるごみ');
    await expect(cell('2027-01-22')).toContainText('参観日');
    // 凡例（家族の色）
    await expect(sheet.locator('.legend')).toContainText('家族');
  });

  test('テンプレート（ゴミ出し）で 5 件入り、編集・削除できる', async ({ page }) => {
    await open(page);
    await tab(page, '予定');
    await page.getByTestId('tpl-gomi').click();
    const list = page.getByTestId('ev-list').locator('li');
    await expect(list).toHaveCount(5);
    await page.getByRole('button', { name: 'プラを編集' }).click();
    await page.getByTestId('ev-title').fill('プラスチック');
    await page.getByTestId('ev-add').click();
    await expect(page.getByTestId('ev-list')).toContainText('プラスチック');
    await page.getByRole('button', { name: 'びん・缶を削除' }).click();
    await expect(list).toHaveCount(4);
  });

  test('ICS: 入れた予定を RRULE つきで書き出す', async ({ page }) => {
    await open(page);
    await tab(page, '予定');
    await addEvent(page, { title: '資源ごみ', kind: 'nth', nths: ['第2', '第4'], nthDay: '水' });
    await addEvent(page, { title: '結婚記念日', kind: 'yearly' });
    const [dl] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'ICS', exact: true }).click()]);
    expect(dl.suggestedFilename()).toBe('koyomi-2027.ics');
    const text = readFileSync((await dl.path())!, 'utf8');
    expect(text).toContain('BEGIN:VCALENDAR');
    expect(text).toContain('SUMMARY:資源ごみ');
    expect(text).toContain('RRULE:FREQ=MONTHLY;BYDAY=2WE,4WE;UNTIL=20271231');
    expect(text).toContain('RRULE:FREQ=YEARLY;UNTIL=20271231');
    expect(text.split('\r\n').length).toBeGreaterThan(10);
  });

  test('設定と予定は自動で保存され、再読み込みで戻る。名前をつけて保存して開ける', async ({ page }) => {
    await open(page);
    await layout(page, '月間');
    await page.getByTestId('year').selectOption('2028');
    await pick(page, '週の始まり', '月曜始まり');
    await tab(page, '表示');
    await page.getByTestId('show-rokuyou').check();
    await tab(page, 'デザイン');
    await labelOf(page.getByTestId('themes'), '藍（あい）').click();
    await page.getByTestId('title').fill('わが家の暦');
    await tab(page, '予定');
    await addEvent(page, { title: '誕生日', kind: 'once', date: '2028-02-29' });
    await tab(page, '保存');
    await page.getByTestId('save-name').fill('家族用');
    await page.getByTestId('save-btn').click();
    await expect(page.getByTestId('saved-list')).toContainText('家族用');
    await page.waitForTimeout(400);
    await page.reload();
    await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
    await expect(page.getByTestId('year')).toHaveValue('2028');
    await expect(page.getByTestId('pv-info')).toContainText('全 12 ページ');
    const sheets = await printSheets(page);
    await expect(sheets.nth(1).locator('.d[data-date="2028-02-29"]')).toContainText('誕生日');
    await expect(sheets.first().locator('.wh').first()).toHaveText('月');
    await expect(sheets.first().locator('.rk').first()).toBeVisible();
    await expect(sheets.first().locator('.ph-title')).toHaveText('わが家の暦');
    await page.emulateMedia({ media: 'screen' });
    // 設定を変えてから、保存したものを開くと戻る
    await page.getByTestId('year').selectOption('2026');
    await tab(page, '保存');
    await page.getByTestId('saved-list').getByRole('button', { name: '開く' }).click();
    await tab(page, 'レイアウト');
    await expect(page.getByTestId('year')).toHaveValue('2028');
  });

  test('外部への通信は 0 件（操作・印刷プレビュー・書き出しを通して）', async ({ page, context }) => {
    const ext: string[] = [];
    watchExternal(context, ext);
    await open(page);
    for (const l of ['月間', '2 か月', '週間', '卓上', '手帳リフィル', '年間']) await layout(page, l);
    await tab(page, '予定');
    await page.getByTestId('tpl-school').click();
    await tab(page, 'デザイン');
    await page.getByTestId('mono').check();
    await page.getByTestId('cover').check();
    await printSheets(page);
    await page.emulateMedia({ media: 'screen' });
    await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: 'ICS', exact: true }).click()]);
    await page.goto('rokuyou/');
    await page.goto('terms/');
    expect(ext).toEqual([]);
  });

  test('キーボード: ← → でページ、1〜5 でタブ', async ({ page }) => {
    await open(page);
    await layout(page, '月間');
    await page.locator('.pv-info').click();
    await page.keyboard.press('ArrowRight');
    await page.keyboard.press('ArrowRight');
    await expect(page.getByTestId('page-no')).toHaveText('3 / 12 ページ');
    await expect(page.locator('.pv-inner .mh-num')).toHaveText('3');
    await page.keyboard.press('ArrowLeft');
    await expect(page.getByTestId('page-no')).toHaveText('2 / 12 ページ');
    await page.keyboard.press('3');
    await expect(page.getByRole('tab', { name: /^予定/ })).toHaveAttribute('aria-selected', 'true');
    // タブの中では ← → でタブを移動
    await page.getByRole('tab', { name: /^予定/ }).focus();
    await page.keyboard.press('ArrowRight');
    await expect(page.getByRole('tab', { name: 'デザイン' })).toBeFocused();
  });

  test('ダークモード（画面のみ）: 画面は暗く、紙は白いまま', async ({ page }) => {
    await page.emulateMedia({ colorScheme: 'dark' });
    await open(page);
    const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
    expect(bg).toBe('rgb(20, 23, 28)');
    expect(await page.locator('.pv-inner .sheet').evaluate((e) => getComputedStyle(e).backgroundColor)).toBe('rgb(255, 255, 255)');
    await page.getByRole('button', { name: /画面の色/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
    await page.getByRole('button', { name: /画面の色/ }).click();
    await expect(page.locator('html')).toHaveAttribute('data-theme', 'light');
    expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe('rgb(246, 244, 238)');
  });

  test('ランディングのおすすめ設定: /takujou/ は卓上、/rokuyou/ は六曜つき。保存がある人には切り替えの案内', async ({ page }) => {
    await open(page, 'takujou/');
    await expect(page.getByTestId('pv-info')).toContainText('はがき・148×100 mm');
    await page.waitForTimeout(400); // 自動保存を待つ
    await open(page, 'rokuyou/');
    // 保存済み（卓上）の設定が優先され、案内が出る
    await expect(page.getByText('前回の設定で表示しています')).toBeVisible();
    await page.getByRole('button', { name: 'このページのおすすめの設定にする' }).click();
    await expect(page.getByTestId('pv-info')).toContainText('A4・297×210 mm');
    await expect(page.locator('.pv-inner .rk').first()).toBeVisible();
  });

  test('スマホ幅で横にはみ出さない', async ({ page }) => {
    await page.setViewportSize({ width: 360, height: 760 });
    await open(page);
    for (const t of ['レイアウト', '表示', '予定', 'デザイン', '保存']) {
      await tab(page, t);
      const w = await page.evaluate(() => document.documentElement.scrollWidth);
      expect(w, t).toBeLessThanOrEqual(360);
    }
  });
});
