import { expect, test } from '@playwright/test';
import { readFileSync } from 'node:fs';
import { cell, downloadText, generate, grid, open, pick, tab, watchExternal } from './helpers.ts';

test.describe('シフト表を作る流れ', () => {
  test('メンバー登録 → 自動作成 → 手直し → 集計（外部への通信 0 件）', async ({ page, context }) => {
    test.setTimeout(90_000);
    const external: string[] = [];
    watchExternal(context, external);
    await open(page);
    // はじめては来月（2027 年 1 月）の見本つきの表
    await expect(page.getByRole('heading', { name: '2027年1月', level: 2 })).toBeVisible();
    await expect(grid(page).getByRole('rowheader')).toHaveCount(6 + 2); // 見本 6 人 + 人数の行（早番・遅番）

    // メンバーを追加・条件を入れる
    await tab(page, 'メンバー');
    await page.getByLabel('名前', { exact: true }).first().fill('小林');
    await page.getByRole('button', { name: '追加', exact: true }).click();
    await expect(page.getByRole('heading', { name: 'メンバー（7 人）' })).toBeVisible();
    const last = page.locator('.member').last();
    await last.getByLabel('時給').fill('1100');
    await last.getByLabel('時給').blur();
    await last.getByLabel('日数 上限').fill('8');
    await last.getByLabel('日数 上限').blur();
    await page.locator('summary', { hasText: 'まとめて追加' }).click();
    await page.getByLabel('名前の一覧').fill('加藤\n吉田');
    await page.getByRole('button', { name: 'まとめて追加' }).click();
    await expect(page.getByRole('heading', { name: 'メンバー（9 人）' })).toBeVisible();

    // 希望休（K キー）と、同じ日に入れない組み合わせ
    await tab(page, 'シフト表');
    await pick(page, 0, 4);
    await page.keyboard.press('Shift+ArrowRight');
    await page.keyboard.press('k');
    await expect(cell(page, 0, 4).locator('.wish')).toHaveCount(1);
    await expect(cell(page, 0, 5).locator('.wish')).toHaveCount(1);
    await tab(page, '自動作成');
    await page.getByRole('combobox', { name: '1 人目' }).selectOption({ label: '佐藤' });
    await page.getByRole('combobox', { name: '2 人目' }).selectOption({ label: '鈴木' });
    await page.getByRole('button', { name: '組み合わせを追加' }).click();
    await expect(page.locator('.ov-list')).toContainText('佐藤 と 鈴木');

    await generate(page);
    await expect(page.locator('.ok-msg')).toContainText('すべて守れています');
    await tab(page, 'シフト表');
    // 希望休の日は勤務でない
    for (const d of [4, 5]) await expect(cell(page, 0, d).locator('.v')).toHaveText('休');
    // 不足の日はない（人数の行に short がない）
    await expect(page.locator('td.need.short')).toHaveCount(0);

    // 手直し: 1/10 の山田を遅番に（数字キー 2）→ 固定される
    await pick(page, 0, 10);
    await page.keyboard.press('2');
    await expect(cell(page, 0, 10).locator('.v')).toHaveText('遅');
    await expect(cell(page, 0, 10)).toHaveClass(/locked/);
    // 作り直しても固定は残る
    await tab(page, '自動作成');
    await page.getByRole('button', { name: '別の案を作る' }).click();
    await expect(page.locator('.toast-msg')).toContainText('シフトを作りました', { timeout: 20_000 });
    await tab(page, 'シフト表');
    await expect(cell(page, 0, 10).locator('.v')).toHaveText('遅');

    // 集計
    await tab(page, '集計');
    const rows = page.locator('.sum-table tbody tr');
    await expect(rows).toHaveCount(9);
    const kobayashi = rows.filter({ hasText: '小林' });
    const days = Number(await kobayashi.locator('td').first().innerText().then((t) => t.match(/^\d+/)![0]));
    expect(days).toBeLessThanOrEqual(8);
    await expect(kobayashi.locator('td').last()).toContainText('円');
    await expect(page.locator('.kpi').filter({ hasText: '人数の不足' })).toContainText('なし');
    await expect(page.locator('.day-table td.need.short')).toHaveCount(0);
    expect(external).toEqual([]);
  });

  test('キーボード入力・元に戻す・やり直し・コピーと貼り付け・なぞってぬる・週間表示', async ({ page }) => {
    await open(page);
    await pick(page, 0, 1);
    await page.keyboard.press('1');
    await page.keyboard.press('2');
    await expect(cell(page, 0, 1).locator('.v')).toHaveText('早');
    await expect(cell(page, 0, 2).locator('.v')).toHaveText('遅');
    // 矢印キーで移動して入れる
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('3');
    await expect(cell(page, 1, 3).locator('.v')).toHaveText('休');
    await page.keyboard.press('Control+z');
    await expect(cell(page, 1, 3).locator('.v')).toHaveText('');
    await page.keyboard.press('Control+y');
    await expect(cell(page, 1, 3).locator('.v')).toHaveText('休');
    await page.getByRole('button', { name: '元に戻す' }).click();
    await expect(cell(page, 1, 3).locator('.v')).toHaveText('');
    await page.getByRole('button', { name: 'やり直し' }).click();
    await expect(cell(page, 1, 3).locator('.v')).toHaveText('休');
    // 範囲コピー（1/1〜1/2 の山田）→ 佐藤の 1/10 に貼り付け
    await cell(page, 0, 1).click();
    await cell(page, 0, 2).click({ modifiers: ['Shift'] });
    await expect(page.locator('.sel-info')).toContainText('2 マス');
    await page.getByRole('button', { name: 'コピー', exact: true }).click();
    await cell(page, 1, 10).click();
    await page.getByRole('button', { name: '貼り付け', exact: true }).click();
    await expect(cell(page, 1, 10).locator('.v')).toHaveText('早');
    await expect(cell(page, 1, 11).locator('.v')).toHaveText('遅');
    // ドラッグで範囲を選んで 0 で消す
    await cell(page, 1, 10).hover();
    await page.mouse.down();
    await cell(page, 1, 11).hover();
    await page.mouse.up();
    await page.keyboard.press('0');
    await expect(cell(page, 1, 10).locator('.v')).toHaveText('');
    await expect(cell(page, 1, 11).locator('.v')).toHaveText('');
    // なぞってぬる
    await page.getByRole('radio', { name: 'なぞってぬる' }).click();
    await page.locator('.chip', { hasText: '遅番' }).click();
    await cell(page, 2, 5).hover();
    await page.mouse.down();
    await cell(page, 2, 6).hover();
    await cell(page, 2, 7).hover();
    await page.mouse.up();
    for (const d of [5, 6, 7]) await expect(cell(page, 2, d).locator('.v')).toHaveText('遅');
    await page.getByRole('button', { name: '元に戻す' }).click();
    for (const d of [5, 6, 7]) await expect(cell(page, 2, d).locator('.v')).toHaveText('');
    // 週間表示（月曜はじまり。1/1 の週は 1〜3 日）
    await page.getByRole('radio', { name: '週間' }).click();
    await expect(grid(page).locator('thead .day-h')).toHaveCount(3);
    await page.getByRole('button', { name: '次の週 →' }).click();
    await expect(grid(page).locator('thead .day-h')).toHaveCount(7);
    await expect(page.locator('.week-range')).toHaveText('（1/4〜1/10）');
  });

  test('Excel のセルの貼り付け（タブ区切り）', async ({ page, context }) => {
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await open(page);
    await cell(page, 0, 1).click();
    await page.evaluate(() => {
      const dt = new DataTransfer();
      dt.setData('text/plain', '早\t遅番\t休\n遅\t\t早');
      document.querySelector('[role=grid]')!.dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }));
    });
    await expect(cell(page, 0, 2).locator('.v')).toHaveText('遅');
    await expect(cell(page, 0, 3).locator('.v')).toHaveText('休');
    await expect(cell(page, 1, 1).locator('.v')).toHaveText('遅');
    await expect(cell(page, 1, 3).locator('.v')).toHaveText('早');
  });

  test('保存と復元（再読み込み・複数の表・翌月の表・削除）', async ({ page }) => {
    await open(page);
    await pick(page, 0, 1);
    await page.keyboard.press('2');
    await expect(cell(page, 0, 1).locator('.v')).toHaveText('遅');
    await page.reload();
    await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
    await expect(cell(page, 0, 1).locator('.v')).toHaveText('遅');
    // 翌月の表（メンバーを引き継ぐ）
    await page.getByRole('button', { name: '翌月の表を作る' }).click();
    const dlg = page.getByRole('dialog', { name: 'シフト表を作る' });
    await expect(dlg.getByLabel('月', { exact: true })).toHaveValue('2');
    await dlg.getByRole('button', { name: '作る' }).click();
    await expect(page.getByRole('heading', { name: '2027年2月', level: 2 })).toBeVisible();
    await expect(grid(page).locator('thead .day-h')).toHaveCount(28);
    await expect(grid(page).getByRole('rowheader', { name: '山田' })).toBeVisible();
    await expect(cell(page, 0, 1).locator('.v')).toHaveText('');
    // テンプレートから新しく作る
    await page.getByRole('button', { name: '新しく作る' }).click();
    await dlg.getByRole('combobox', { name: 'テンプレート' }).selectOption('kaigo');
    await dlg.getByLabel(/^名前/).fill('2F 介護');
    await dlg.getByRole('button', { name: '作る' }).click();
    await expect(page.locator('.chip', { hasText: '夜勤' })).toBeVisible();
    const sel = page.getByRole('combobox', { name: 'シフト表' });
    await expect(sel.locator('option')).toHaveCount(3);
    await page.reload();
    await expect(page.getByRole('combobox', { name: 'シフト表' })).toHaveValue(await sel.inputValue());
    // 1 月の表に戻ると、手で入れた遅番が残っている
    await page.getByRole('combobox', { name: 'シフト表' }).selectOption({ label: '2027年1月 シフト表（2027年1月）' });
    await expect(cell(page, 0, 1).locator('.v')).toHaveText('遅');
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: '削除', exact: true }).click();
    await expect(page.getByRole('combobox', { name: 'シフト表' }).locator('option')).toHaveCount(2);
  });

  test('希望休の受付: URL を開いて希望を出す → 返信を取り込む → 自動作成で守る', async ({ page, context }) => {
    test.setTimeout(60_000);
    await context.grantPermissions(['clipboard-read', 'clipboard-write']);
    await open(page);
    await tab(page, '希望休');
    await page.getByRole('button', { name: '受付 URL を作る' }).click();
    const url = await page.getByLabel('受付 URL', { exact: true }).inputValue();
    expect(url).toMatch(/\/bosai_site\/kinmu\/#kibou=[A-Za-z0-9_-]+$/);
    // メンバーの画面
    const staff = await context.newPage();
    await staff.clock.setFixedTime(new Date('2026-12-01T10:00:00+09:00'));
    await staff.goto(url);
    await expect(staff.getByRole('heading', { name: '2027年1月の希望を出す' })).toBeVisible();
    await expect(staff.getByRole('tablist')).toHaveCount(0);
    await staff.getByRole('combobox', { name: 'あなたの名前' }).selectOption('佐藤');
    for (const d of [6, 7, 20]) await staff.getByRole('button', { name: new RegExp(`^1月\\s*${d}\\s*日`) }).click();
    await staff.getByRole('radio', { name: '早番の希望' }).check();
    await staff.getByRole('button', { name: /^1月\s*12\s*日/ }).click();
    await expect(staff.getByRole('button', { name: /^1月\s*6\s*日/ })).toHaveAttribute('aria-pressed', 'true');
    const reply = await staff.getByLabel(/返信用の文字列/).inputValue();
    expect(reply).toContain('休み希望: 6, 7, 20');
    expect(reply).toContain('早 希望: 12');
    expect(reply).toMatch(/KINMU1:[A-Za-z0-9_-]+/);
    await staff.close();
    // 取り込む（手書きの 1 行もまぜる）
    await page.getByRole('textbox', { name: '返ってきた希望' }).fill(`${reply}\n高橋 3,4`);
    await page.getByRole('button', { name: '取り込む' }).click();
    await expect(page.getByRole('status').filter({ hasText: '取り込みました' })).toContainText('佐藤、高橋');
    await expect(page.locator('.wish-list')).toContainText('佐藤：休み希望 6日、7日、20日');
    await generate(page);
    await tab(page, 'シフト表');
    for (const d of [6, 7, 20]) await expect(cell(page, 1, d).locator('.v')).toHaveText('休');
    for (const d of [3, 4]) await expect(cell(page, 3, d).locator('.v')).toHaveText('休');
  });

  test('出力: CSV（Excel 用）・iCal・PNG・バックアップの保存と読み込み', async ({ page }) => {
    test.setTimeout(60_000);
    await open(page);
    await generate(page);
    await tab(page, '印刷・出力');
    const csv = await downloadText(page, () => page.getByRole('button', { name: 'Excel 用 CSV' }).click());
    expect(csv.name).toBe('shift_2027-01.csv');
    expect(csv.text.startsWith('﻿氏名,1/1(金・祝),1/2(土)')).toBe(true);
    expect(csv.text.split('\r\n')[1]).toMatch(/^山田,[早遅休]/);
    const utf8 = await downloadText(page, () => page.getByRole('button', { name: 'CSV（UTF-8）' }).click());
    expect(utf8.text.startsWith('氏名,')).toBe(true);
    await page.getByRole('combobox', { name: 'メンバー' }).selectOption({ label: '佐藤' });
    const ics = await downloadText(page, () => page.getByRole('button', { name: 'カレンダー用ファイル（.ics）' }).click());
    expect(ics.name).toBe('shift_2027-01_member2.ics');
    expect(ics.text).toContain('BEGIN:VCALENDAR');
    expect(ics.text).toMatch(/DTSTART;TZID=Asia\/Tokyo:202701\d\dT(090000|130000)/);
    const [png] = await Promise.all([page.waitForEvent('download'), page.getByRole('button', { name: '画像（PNG）' }).click()]);
    const buf = readFileSync((await png.path())!);
    expect(buf.subarray(1, 4).toString()).toBe('PNG');
    expect(buf.readUInt32BE(16)).toBeGreaterThan(1000); // 幅（2 倍）
    // バックアップ → 表を消す → 読み込む
    const backup = await downloadText(page, () => page.getByRole('button', { name: 'バックアップを保存（JSON）' }).click());
    const data = JSON.parse(backup.text);
    expect(data.app).toBe('kinmu');
    expect(data.sheets.length).toBe(1);
    const first = data.sheets[0].cells.m1.slice(0, 5);
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: '削除', exact: true }).click();
    await tab(page, '印刷・出力');
    await page.getByLabel('バックアップのファイル').setInputFiles({ name: 'b.json', mimeType: 'application/json', buffer: Buffer.from(backup.text) });
    await expect(page.locator('.toast-msg')).toContainText('1 件のシフト表を読み込みました');
    await tab(page, 'シフト表');
    const pm: Record<string, string> = { early: '早', late: '遅', off: '休', yukyu: '有', '': '' };
    for (let d = 1; d <= 5; d++) await expect(cell(page, 0, d).locator('.v')).toHaveText(pm[first[d - 1]]);
  });

  test('勤務パターンの編集とテンプレートの入れ替え', async ({ page }) => {
    await open(page);
    await tab(page, '勤務パターン');
    const first = page.locator('.pattern').first();
    await first.getByLabel('開始').fill('08:00');
    await first.getByLabel('開始').blur();
    await expect(first.locator('.pattern-hours')).toContainText('実働 8 時間');
    await page.getByRole('button', { name: '＋ 勤務パターンを追加' }).click();
    await expect(page.locator('.pattern')).toHaveCount(5);
    await page.getByRole('radio', { name: /コンビニ/ }).check();
    page.once('dialog', (d) => d.accept());
    await page.getByRole('button', { name: 'このテンプレートの勤務パターンにする' }).click();
    await expect(page.locator('.pattern')).toHaveCount(5);
    await expect(page.locator('.pattern').first().getByLabel('名前')).toHaveValue('朝');
    await tab(page, '自動作成');
    await expect(page.locator('.req-table tbody tr')).toHaveCount(4);
  });
});
