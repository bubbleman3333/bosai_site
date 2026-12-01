import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { LANDINGS } from '../src/site.ts';
import { SAMPLE, fillNum, fixToday, seed, stored, tab, watchExternal } from './helpers.ts';

const PX_PER_MM = 96 / 25.4;

test.beforeEach(async ({ page }) => {
  await fixToday(page);
});

test('タイムカードに入力 → 集計 → 残業代（月給から単価・時間外・深夜）', async ({ page }) => {
  await page.goto('./');
  const set = async (id: string, v: string) => {
    const el = page.getByTestId(id);
    await el.fill(v);
    await el.press('Tab');
  };
  await set('tc-start-1', '9:00');
  await set('tc-end-1', '20:00');
  await set('tc-brk-1', '60');
  await set('tc-start-3', '1300');
  await set('tc-end-3', '23:30');
  await set('tc-brk-3', '1:00');
  await expect(page.getByTestId('tc-work-1')).toHaveText('10:00');
  await expect(page.getByTestId('tc-work-3')).toHaveText('9:30');
  await expect(page.getByTestId('sum-ot')).toHaveText('3:30');
  await expect(page.getByTestId('sum-night')).toHaveText('1:30');
  await expect(page.getByTestId('sum-lines').locator('[data-line=reg] td')).toHaveText('16:00');
  await page.getByTestId('to-zangyou').click();
  await expect(page.getByRole('tab', { name: /残業代/ })).toHaveAttribute('aria-selected', 'true');
  await fillNum(page, 'w-salary', 300000);
  await fillNum(page, 'w-excluded', 20000);
  await fillNum(page, 'w-holidays', 125);
  await fillNum(page, 'w-daily-hours', 8);
  await expect(page.getByTestId('unit')).toHaveText('1,750円');
  await expect(page.getByTestId('unit-formula')).toContainText('160 時間');
  // 3.5 時間 × 1,750 × 1.25 = 7,656.25 → 7,656 円、深夜 1.5 × 1,750 × 0.25 = 656.25 → 656 円
  await expect(page.locator('[data-line=ot] td').last()).toHaveText('7,656円');
  await expect(page.locator('[data-line=night] td').last()).toHaveText('656円');
  await expect(page.getByTestId('z-total')).toHaveText('8,312円');
  // 割増率を会社の規程に合わせて変える
  await page.locator('#rates summary').click();
  await fillNum(page, 'rate-ot', 30);
  await expect(page.locator('[data-line=ot] td').last()).toHaveText('7,963円');
  // 時給の人は所定内も
  await page.getByTestId('w-type').getByText('時給').click();
  await fillNum(page, 'w-hourly', 1200);
  await expect(page.locator('[data-line=reg] td').last()).toHaveText('19,200円');
});

test('直接入力: 月 70 時間の時間外は 60 時間超を 50% に分ける', async ({ page }) => {
  await page.goto('60jikan/');
  await page.getByTestId('w-type').getByText('時給').click();
  await fillNum(page, 'w-hourly', 2000);
  await expect(page.getByTestId('z-src').getByRole('radio', { name: '時間を直接入れる' })).toBeChecked();
  await fillNum(page, 'z-ot', 70);
  await fillNum(page, 'z-night', 0);
  await expect(page.locator('[data-line=ot] td').first()).toHaveText('60:00');
  await expect(page.locator('[data-line=ot60] td').first()).toHaveText('10:00');
  await expect(page.getByTestId('z-total')).toHaveText('180,000円');
});

test('1 日の計算: 夜勤・休憩の注意・タイムカードに入れる', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('d-start').fill('22:00');
  await page.getByTestId('d-end').fill('7:00');
  await page.getByTestId('d-brk').fill('2:00-3:00');
  await expect(page.getByTestId('d-work')).toHaveText('8:00');
  await expect(page.getByTestId('d-night')).toHaveText('6:00');
  await page.getByTestId('d-brk').fill('30');
  await expect(page.getByTestId('break-warn')).toContainText('60 分');
  await page.getByTestId('d-brk').fill('60');
  await page.getByTestId('d-date').fill('2026-12-08');
  await page.getByTestId('d-add').click();
  await expect(page.getByTestId('tc-start-8')).toHaveValue('22:00');
  await expect(page.getByTestId('tc-work-8')).toHaveText('8:00');
});

test('貼り付けで取り込み・エラー表示・元に戻す・CSV で保存', async ({ page }) => {
  await page.goto('timecard/');
  await page.locator('#tc-import summary').click();
  await page.getByTestId('tc-paste').fill('1\t火\t9:00\t18:00\t1:00\n2\t水\t9:00\t19:00\t60\n12/3\t木\t8:30\t17:30\t60\n45\t9:00\t18:00');
  await page.getByTestId('tc-import').click();
  await expect(page.getByTestId('tc-errors')).toContainText('4 行目');
  await expect(page.getByTestId('tc-work-2')).toHaveText('9:00');
  await expect(page.getByTestId('sum-ot')).toHaveText('1:00');
  const dl = page.waitForEvent('download');
  await page.getByTestId('tc-csv').click();
  const csv = readFileSync(await (await dl).path(), 'utf8');
  expect(csv.startsWith('﻿日付,出勤,退勤,休憩')).toBe(true);
  expect(csv).toContain('2026-12-02,9:00,19:00,60');
  await page.getByRole('button', { name: '元に戻す' }).click();
  await expect(page.getByTestId('tc-work-2')).toHaveText('');
});

test('打刻メモ: 出勤・休憩・退勤が今日のタイムカードに入り、再読み込みしても残る', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('punch-in').click();
  await expect(page.getByTestId('punch-in')).toContainText('10:00');
  await page.getByTestId('punch-break').click();
  await expect(page.getByTestId('punch-break')).toContainText('休憩おわり');
  await page.clock.setFixedTime(new Date('2026-12-15T10:45:00+09:00'));
  await page.getByTestId('punch-break').click();
  await page.clock.setFixedTime(new Date('2026-12-15T19:15:00+09:00'));
  await page.getByTestId('punch-out').click();
  await expect(page.getByTestId('punch-sum')).toContainText('8 時間 30 分');
  const d = await stored(page);
  expect(d.days['2026-12-15']).toMatchObject({ start: '10:00', end: '19:15', brk: '10:00-10:45' });
  await page.reload();
  await expect(page.getByTestId('tc-end-15')).toHaveValue('19:15');
});

test('有給: 付与日数（比例→通常）・記録・残り・年 5 日', async ({ page }) => {
  await page.goto('yuukyuu-fuyo/');
  await page.getByTestId('l-hire').fill('2024-04-01');
  await page.getByTestId('l-weekdays').selectOption('3');
  await fillNum(page, 'l-weekhours', 18);
  await expect(page.getByTestId('l-kubun')).toContainText('週 3 日');
  await expect(page.getByTestId('l-last')).toHaveText('6 日');
  await expect(page.getByTestId('l-next')).toHaveText('8 日');
  await expect(page.locator('#fuyo')).toContainText('2027年10月1日');
  // 2024-10 の 5 日は 2026-10-01 に時効。2025-10 の 6 日 ＋ 2026-10 の 6 日
  await expect(page.getByTestId('l-left')).toHaveText('12 日');
  await expect(page.locator('#gonichi')).toContainText('対象になっていません');
  await page.getByTestId('lr-date').fill('2026-12-10');
  await page.getByTestId('lr-add').click();
  await page.getByTestId('lr-unit').getByText('半日').click();
  await page.getByTestId('lr-date').fill('2026-12-11');
  await page.getByTestId('lr-add').click();
  await expect(page.getByTestId('l-left')).toHaveText('10.5 日');
  await expect(page.getByTestId('lr-list').locator('li')).toHaveCount(2);
  // 週 5 日にすると通常の付与
  await page.getByTestId('l-weekdays').selectOption('5');
  await fillNum(page, 'l-weekhours', 40);
  await expect(page.getByTestId('l-kubun')).toContainText('通常');
  await expect(page.getByTestId('l-left')).toHaveText('21.5 日');
  await expect(page.getByTestId('l-five-num')).toContainText('1.5');
  await expect(page.getByTestId('l-five-num')).toContainText('あと 3.5 日');
  await expect(page.locator('[data-testid=fuyo-grid] tr.hl th')).toContainText('通常');
  // 削除して元に戻す
  await page.getByTestId('lr-list').getByRole('button', { name: /削除/ }).first().click();
  await expect(page.getByTestId('l-left')).toHaveText('22 日');
  await page.getByRole('button', { name: '元に戻す' }).click();
  await expect(page.getByTestId('l-left')).toHaveText('21.5 日');
  const d = await stored(page);
  expect(d.leave.records).toHaveLength(2);
});

test('換算・最低賃金・36 協定の上限', async ({ page }) => {
  await page.goto('jikyuu-kansan/');
  await fillNum(page, 'c-amount', 1200);
  await expect(page.getByTestId('c-monthly')).toHaveText('192,000円');
  await expect(page.getByTestId('c-annual')).toHaveText('2,304,000円');
  await page.getByTestId('s-type').getByText('時給').click();
  await fillNum(page, 's-min', 1300);
  await fillNum(page, 's-amount', 1250);
  await expect(page.getByTestId('s-diff')).toHaveText('−50円');
  await fillNum(page, 'j-ot-0', 50);
  await page.getByTestId('j-ot-1').fill('95');
  await page.getByTestId('j-hol-1').fill('8');
  await page.getByTestId('j-hol-1').blur();
  await expect(page.getByTestId('j-basic').locator('li.ng')).toHaveCount(1);
  await expect(page.getByTestId('j-special').locator('li.ng')).toHaveCount(1);
  await expect(page.getByTestId('j-special')).toContainText('103');
});

test('印刷レイアウト: A4 縦（幅 190mm・1 枚に収まる）・画面の部品は出さない', async ({ page }) => {
  await seed(page, SAMPLE);
  await page.goto('./');
  await tab(page, '明細');
  await page.getByTestId('p-name').fill('山田 花子');
  await page.getByTestId('p-note').fill('12/28 は有給の予定');
  expect(await page.locator('#page-size').evaluate((e) => e.textContent)).toBe('@page{size:A4 portrait;margin:10mm}');
  await page.emulateMedia({ media: 'print' });
  const sheet = page.locator('#print-root .print-sheet');
  await expect(sheet).toBeVisible();
  const box = (await sheet.boundingBox())!;
  expect(Math.abs(box.width - 190 * PX_PER_MM)).toBeLessThan(2);
  expect(box.height).toBeLessThanOrEqual(277 * PX_PER_MM);
  await expect(sheet.locator('.ps-table tbody tr')).toHaveCount(31);
  await expect(sheet.locator('.ps-table tfoot')).toContainText('10:30');
  await expect(sheet.locator('.ps-paytable .ps-total')).toContainText('円');
  await expect(sheet).toContainText('山田 花子');
  await expect(sheet.locator('.ps-note')).toHaveText('12/28 は有給の予定');
  await expect(sheet.locator('.ps-src')).toContainText('厚生労働省');
  for (const sel of ['.site-header', '#main', '.site-footer', '#rt', '.ad-slot', '.toast-area']) {
    const loc = page.locator(sel).first();
    if (await loc.count()) await expect(loc).toBeHidden();
  }
  // 勤務表だけ
  await page.emulateMedia({ media: 'screen' });
  await page.getByTestId('p-what').getByText('勤務表だけ').click();
  await page.emulateMedia({ media: 'print' });
  await expect(sheet.locator('.ps-pay')).toHaveCount(0);
});

test('PDF: A4 縦 1 ページ', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium');
  await seed(page, SAMPLE);
  await page.goto('./');
  await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
  const pdf = await page.pdf({ preferCSSPageSize: true, printBackground: true });
  const text = pdf.toString('latin1');
  expect((text.match(/\/Type\s*\/Page[^s]/g) ?? []).length).toBe(1);
  const m = /\/MediaBox\s*\[\s*0 0 ([\d.]+) ([\d.]+)\s*\]/.exec(text)!;
  // A4 縦 = 210 × 297mm = 595.3 × 841.9pt
  expect(Math.abs(Number(m[1]) - 595.3)).toBeLessThan(2);
  expect(Math.abs(Number(m[2]) - 841.9)).toBeLessThan(2);
});

test('保存と復元: バックアップを保存 → すべて消す → バックアップから戻す', async ({ page }) => {
  await seed(page, SAMPLE);
  await page.goto('./');
  await tab(page, '明細');
  await page.getByTestId('cl-base').check();
  const dl = page.waitForEvent('download');
  await page.getByTestId('backup').click();
  const file = await (await dl).path();
  const json = JSON.parse(readFileSync(file, 'utf8'));
  expect(json.app).toBe('hataraku');
  expect(Object.keys(json.data.days)).toHaveLength(12);
  await page.getByTestId('clear-all').click();
  await expect(page.locator('#data')).toContainText('タイムカード 0 日分');
  // 「元に戻す」は使わず、ファイルから戻す
  await page.waitForTimeout(100);
  const chooser = page.waitForEvent('filechooser');
  await page.getByTestId('restore').click();
  await (await chooser).setFiles(file);
  await expect(page.locator('#data')).toContainText('タイムカード 12 日分・有給 5 件');
  await expect(page.getByTestId('cl-base')).toBeChecked();
  await page.reload();
  await tab(page, '勤務');
  await expect(page.getByTestId('sum-ot')).toHaveText('10:30');
});

test('ダークモードの切り替えが保存される・キーボードで画面を切り替え', async ({ page }) => {
  await page.goto('./');
  await page.getByTestId('theme').click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.locator('body').press('3');
  await expect(page.getByRole('tab', { name: /有給/ })).toHaveAttribute('aria-selected', 'true');
  await page.getByRole('tab', { name: /有給/ }).press('ArrowRight');
  await expect(page.getByRole('tab', { name: /換算/ })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('tab', { name: /換算/ })).toBeFocused();
});

test('外部への通信が 0 件（全画面・操作・全ランディング）', async ({ page }) => {
  test.setTimeout(90_000);
  const ext: string[] = [];
  watchExternal(page, ext);
  await seed(page, SAMPLE);
  await page.goto('./');
  for (const t of ['残業代', '有給', '換算', '明細', '勤務']) await tab(page, t);
  await page.getByTestId('punch-in').click();
  for (const l of LANDINGS) await page.goto(l.path);
  await page.goto('terms/');
  await page.goto('privacy/');
  expect(ext).toEqual([]);
});
