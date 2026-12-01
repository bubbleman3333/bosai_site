// 実際の Electron アプリを起動して操作する。xvfb などのディスプレイが要る。
const { test, expect, _electron: electron } = require('@playwright/test');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');

let app, page, dir;

test.beforeEach(async () => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'hikidashi-e2e-'));
  app = await electron.launch({
    args: [path.join(__dirname, '..'), '--no-sandbox'],
    env: { ...process.env, HIKIDASHI_USER_DATA: dir, HIKIDASHI_SHOW_ON_START: '1' },
  });
  page = await app.firstWindow();
  await page.waitForSelector('#search');
});

test.afterEach(async () => {
  await app.close();
  fs.rmSync(dir, { recursive: true, force: true });
});

const writeClip = (text) => app.evaluate(({ clipboard }, t) => clipboard.writeText(t), text);
const readClip = () => app.evaluate(({ clipboard }) => clipboard.readText());
// コピーするとウィンドウが隠れる（すぐ貼り付けられるように）ので、続けて操作するときは出し直す
const showWin = () => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].show());

test('コピーした文字が履歴にたまり、検索して Enter でコピーし直せる', async () => {
  await writeClip('最初のコピー');
  await expect(page.locator('#history-list .item')).toHaveCount(1, { timeout: 5000 });
  await writeClip('二番目 ＡＢＣ');
  await expect(page.locator('#history-list .item').first()).toContainText('二番目');
  await page.fill('#search', '最初');
  await expect(page.locator('#history-list .item')).toHaveCount(1);
  await page.keyboard.press('Enter');
  await expect.poll(readClip).toBe('最初のコピー');
  // 使ったものは先頭へ
  await page.fill('#search', '');
  await expect(page.locator('#history-list .item').first()).toContainText('最初のコピー');
});

test('ピン留めは「ピン以外を消す」で残る。一時停止中は記録しない', async () => {
  await writeClip('残したい');
  await expect(page.locator('#history-list .item')).toHaveCount(1, { timeout: 5000 });
  await writeClip('消える');
  await expect(page.locator('#history-list .item')).toHaveCount(2);
  await page.locator('#history-list .item', { hasText: '残したい' }).getByRole('button', { name: 'ピン留め' }).click();
  await page.click('#clear-history');
  await expect(page.locator('#history-list .item')).toHaveCount(1);
  await expect(page.locator('#history-list .item')).toContainText('残したい');

  await page.click('#tab-settings');
  await page.check('#set-paused');
  await writeClip('記録されないはず');
  await page.waitForTimeout(1500);
  await page.click('#tab-history');
  await expect(page.locator('#paused-banner')).toBeVisible();
  await expect(page.locator('#history-list .item')).toHaveCount(1);
});

test('定型文: {入力:…} を聞いてから展開してコピーする。新規作成と無料版の上限', async () => {
  await page.click('#tab-templates');
  await page.locator('#template-list .item', { hasText: 'お礼（メール）' }).click();
  await page.fill('#input-fields input', '佐藤');
  await expect(page.locator('#input-preview')).toContainText('佐藤 様');
  await page.click('#input-form button[type=submit]');
  await expect.poll(readClip).toContain('佐藤 様\n\nお世話になっております。');
  await expect.poll(() => app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isVisible())).toBe(false);
  await showWin();

  for (const n of ['A', 'B']) {
    await page.click('#new-template');
    await page.fill('#tpl-name', `追加${n}`);
    await page.fill('#tpl-body', `本文${n} {日付}`);
    await page.click('#tpl-form button[type=submit]');
    await expect(page.locator('#tpl-form')).toBeHidden();
  }
  await expect(page.locator('#template-count')).toContainText('5 / 5');
  await page.click('#new-template');
  await page.fill('#tpl-name', '6件目');
  await page.fill('#tpl-body', 'x');
  await page.click('#tpl-form button[type=submit]');
  await expect(page.locator('#tpl-error')).toContainText('5 件まで');
});

test('全角を半角にそろえる設定、データは再起動後も残る', async () => {
  await page.click('#tab-settings');
  await page.check('#set-halfwidth');
  await page.click('#tab-history');
  await writeClip('ＴＥＬ：０３－１２３４');
  await expect(page.locator('#history-list .item')).toHaveCount(1, { timeout: 5000 });
  await page.keyboard.press('Enter');
  await expect.poll(readClip).toBe('TEL:03-1234');

  await app.close();
  app = await electron.launch({ args: [path.join(__dirname, '..'), '--no-sandbox'], env: { ...process.env, HIKIDASHI_USER_DATA: dir, HIKIDASHI_SHOW_ON_START: '1' } });
  page = await app.firstWindow();
  await expect(page.locator('#history-list .item').first()).toContainText('TEL:03-1234');
  await page.click('#tab-settings');
  await expect(page.locator('#set-halfwidth')).toBeChecked();
});

test('画面のスクリーンショット', async () => {
  for (const t of ['請求書の件、承知しました。明日中にお送りします。', 'https://example.com/docs/manual', '〒100-0001 東京都千代田区千代田1-1', '会議は 14:00 から第2会議室です']) {
    await writeClip(t);
    await page.waitForTimeout(700);
  }
  await page.screenshot({ path: 'docs/screenshot-history.png' });
  await page.click('#tab-templates');
  await page.locator('#template-list .item', { hasText: '受付しました' }).click();
  await page.fill('#input-fields input', '田中');
  await page.screenshot({ path: 'docs/screenshot-template.png' });
  await page.click('#input-cancel');
  await page.screenshot({ path: 'docs/screenshot-templates-list.png' });
});
