import { expect, test } from '@playwright/test';
import { day, fillSheet, open, passScenes, show, start, toClose, watchExternal } from './helpers.ts';

test('新人の 1 日: 出社 → テストの仕事を提出 → 退勤 → 給与明細 → 次の月。外部通信なし', async ({ page }) => {
  test.setTimeout(120_000);
  const external: string[] = [];
  const errors: string[] = [];
  watchExternal(page, external);
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page);
  await start(page);
  await passScenes(page);
  await expect(page.locator('.gb-clock time')).toHaveText(/^9:/);
  // チャットに返事をする
  await show(page, 'チャット');
  while ((await day(page)).msgs.every((m) => !m.choices)) await page.getByRole('button', { name: '15 分待つ' }).click();
  await passScenes(page);
  await page.locator('.gb-msg [data-i="0"]').first().click();
  await expect(page.locator('.gb-msg.is-me').first()).toBeVisible();
  await passScenes(page);
  // テストの仕事
  await show(page, '仕事');
  await page.locator('[data-ticket="bank-test"]').click();
  await page.locator('.gb-task .gb-primary').click();
  await expect(page.locator('.gb-task footer')).toContainText('すべてのケースに OK / NG をつけてください');
  for (let i = 0; i < 4; i++) {
    const c = page.locator('.gb-case').nth(i);
    await c.getByRole('button', { name: 'この値で実行' }).click();
    await passScenes(page);
    if (i === 1) await expect(page.locator('.gb-app output')).toHaveText('手数料 110 円');
    await c.getByRole('button', { name: /証跡/ }).click();
    await passScenes(page);
    await c.getByRole('button', { name: i === 1 ? 'NG' : 'OK', exact: true }).click();
  }
  await page.locator('.gb-task .gb-primary').click();
  await passScenes(page);
  await expect.poll(async () => (await day(page)).tasks[0].status).toBe('done');
  expect((await day(page)).tasks[0].score).toBeGreaterThanOrEqual(90);
  await toClose(page);
  await fillSheet(page);
  await page.getByRole('button', { name: '提出して退勤する' }).click();
  await expect(page.locator('.gb-result')).toContainText('行動のふりかえり');
  await expect(page.locator('.gb-result')).not.toContainText('勤怠の直し');
  await page.getByRole('button', { name: '月末へ（給与明細）' }).click();
  await expect(page.locator('.gb-slip')).toContainText('215,000 円');
  await expect(page.locator('.gb-month')).toContainText('1 か月目の月末');
  await page.locator('[data-move="rest"]').click();
  await page.getByRole('button', { name: '2 か月目へ出勤する' }).click();
  await expect(page.locator('[data-scene="wake"]')).toBeVisible();
  expect((await day(page)).month).toBe(2);
  expect(external).toEqual([]);
  expect(errors).toEqual([]);
});

test('中断と再開: 「戻る」でページにもどり、つづきから同じ時刻で始まる', async ({ page }) => {
  await open(page);
  await start(page, '4 年目', '受発注システムの追加開発');
  await passScenes(page);
  await page.getByRole('button', { name: '休憩 10 分' }).click();
  await passScenes(page);
  const t = (await day(page)).t;
  await page.goBack();
  await expect(page.locator('.gb-root')).toHaveCount(0);
  await expect(page.getByTestId('play')).toHaveText('つづきから出勤する');
  await page.reload();
  await page.getByTestId('play').click();
  await page.getByRole('button', { name: 'つづきから', exact: true }).click();
  expect((await day(page)).t).toBe(t);
  await page.getByRole('button', { name: '中断' }).click();
  await expect(page.locator('.gb-root')).toHaveCount(0);
});

test('在宅の現場: 時計「ふつう」で時間が進み、場面では止まる。AI の答えが届く', async ({ page }) => {
  await open(page);
  await start(page, '10 年目', '予約サービスの開発');
  await passScenes(page);
  expect((await day(page)).style).toBe('remote');
  await show(page, '仕事');
  await page.locator('[data-ticket="web-review"]').click();
  await page.getByRole('button', { name: 'AI エージェントに任せる' }).click();
  await page.getByRole('button', { name: '送る' }).click();
  await page.getByRole('button', { name: '15 分待つ' }).click();
  await passScenes(page);
  await expect(page.locator('.gb-ai')).toContainText('承認して問題ありません');
  await page.locator('.gb-line').nth(6).click();
  await page.getByRole('button', { name: '金額の割合が仕様と違う' }).click();
  await passScenes(page);
  await expect(page.locator('.gb-note')).toContainText('金額の割合');
  const t = (await day(page)).t;
  await page.getByLabel('時計の速さ').selectOption('busy');
  await expect.poll(async () => (await day(page)).t, { timeout: 8000 }).toBeGreaterThan(t);
});

test('画面からはみ出さない', async ({ page }) => {
  await open(page);
  await start(page, '10 年目', '受発注システムの追加開発');
  await passScenes(page);
  for (const what of ['チャット', '仕事'] as const) {
    await show(page, what);
    expect(await page.evaluate(() => document.querySelector('.gb-root-in')!.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
  }
});
