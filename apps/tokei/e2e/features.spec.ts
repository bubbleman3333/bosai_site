import { expect, test, type Page } from '@playwright/test';
import { tab, watchExternal } from './helpers.ts';

// 2026-12-01（火）14:00:00 日本時間
const T0 = new Date('2026-12-01T14:00:00+09:00');

async function setup(page: Page, path = './', time = T0) {
  await page.clock.install({ time });
  await page.goto(path);
  await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
  // ここからは時間を止め、runFor・setSystemTime でだけ進める（結果が毎回同じになるように）
  await page.clock.pauseAt(new Date(time.getTime() + 2000));
}
const sounds = (page: Page) => page.evaluate(() => (window.__tokeiSounds ?? []).map((x) => x.key));
const card = (page: Page, i = 0) => page.getByTestId('timer-card').nth(i);

test.describe('タイマー', () => {
  test('3分タイマー（ランディング）: スタートがすぐ押せて、3 分後に終了・音・タイトル・止める', async ({ page }) => {
    await setup(page, '3pun/');
    const c = card(page);
    await expect(c.getByTestId('timer-time')).toHaveText('03:00');
    await expect(c.getByTestId('timer-toggle')).toBeFocused();
    await c.getByTestId('timer-toggle').click();
    await page.clock.runFor(1000);
    await expect(c.getByTestId('timer-time')).toHaveText('02:59');
    await expect(page).toHaveTitle(/^▶ 02:5\d 3分タイマー｜Tokei$/);
    await page.clock.runFor(179_500);
    await expect(c).toHaveAttribute('data-status', 'done');
    await expect(c.getByTestId('timer-time')).toHaveText(/^\+00:0\d$/);
    await expect(page).toHaveTitle(/^⏰ 時間です/);
    await expect(page.getByRole('status')).toContainText('時間です');
    expect((await sounds(page)).some((k) => k.startsWith('t:'))).toBe(true);
    await c.getByTestId('timer-stop').click();
    await expect(c).toHaveAttribute('data-status', 'idle');
    await expect(c.getByTestId('timer-time')).toHaveText('03:00');
    await expect(page).toHaveTitle(/^3分タイマー｜/);
  });

  test('表示が止まっていても（裏のタブ）開始時刻との差で正確・再読み込みしても続く', async ({ page }) => {
    await setup(page, '10pun/');
    await card(page).getByTestId('timer-toggle').click();
    // 描画のタイマーを動かさずに時刻だけ 4 分進める（裏のタブで間引かれた状態）
    await page.clock.setSystemTime(new Date(T0.getTime() + 2000 + 4 * 60_000));
    await page.clock.runFor(300);
    await expect(card(page).getByTestId('timer-time')).toHaveText('06:00');
    await page.reload();
    await page.clock.runFor(300);
    await expect(card(page)).toHaveAttribute('data-status', 'running');
    await expect(card(page).getByTestId('timer-time')).toHaveText(/^0[56]:\d\d$/);
    // 同じランディングを開き直してもタイマーは増えない
    await expect(page.getByTestId('timer-card')).toHaveCount(1);
  });

  test('ワンタップのプリセットで複数同時・+1分・一時停止・名前の変更・よく使う設定', async ({ page }) => {
    await setup(page);
    const presets = page.getByTestId('presets');
    await presets.getByRole('button', { name: '3分' }).click();
    await presets.getByRole('button', { name: '1分', exact: true }).click();
    await expect(page.getByTestId('timer-card')).toHaveCount(2);
    await expect(card(page, 0).getByRole('heading')).toHaveText('1分タイマー');
    await page.clock.runFor(60_500);
    await expect(card(page, 0)).toHaveAttribute('data-status', 'done');
    await expect(card(page, 1)).toHaveAttribute('data-status', 'running');
    await expect(card(page, 1).getByTestId('timer-time')).toHaveText('02:00');
    await card(page, 1).getByRole('button', { name: '+1分' }).click();
    await expect(card(page, 1).getByTestId('timer-time')).toHaveText('03:00');
    await card(page, 1).getByTestId('timer-toggle').click();
    await page.clock.runFor(10_000);
    await expect(card(page, 1)).toHaveAttribute('data-status', 'paused');
    await expect(card(page, 1).getByTestId('timer-time')).toHaveText('03:00');
    // 名前を変える
    await card(page, 1).getByRole('button', { name: /名前を変える/ }).click();
    await page.getByLabel('タイマーの名前').fill('パスタ');
    await page.keyboard.press('Enter');
    await expect(card(page, 1).getByRole('heading')).toHaveText('パスタ');
    // 時間を決めて作る・よく使う設定
    await page.getByLabel('タイマーの時間（分）').fill('7');
    await page.getByLabel('タイマーの時間（秒）').fill('30');
    await page.locator('#new-name').fill('ゆで卵');
    await page.getByRole('button', { name: '☆ よく使う設定に保存' }).click();
    await expect(page.getByTestId('favs').getByRole('button', { name: /^ゆで卵/ })).toBeVisible();
    await page.getByTestId('add-start').click();
    await expect(card(page, 0).getByRole('heading')).toHaveText('ゆで卵');
    await expect(card(page, 0).getByTestId('timer-time')).toHaveText('07:30');
    await page.getByTestId('favs').getByRole('button', { name: /^ゆで卵/ }).click();
    await expect(page.getByTestId('timer-card')).toHaveCount(4);
  });

  test('決まった時刻まで（?at=15:00）: 14:00 なら 1 時間', async ({ page }) => {
    await setup(page, './?at=15:00');
    await expect(card(page).getByRole('heading')).toHaveText('15:00まで');
    await expect(card(page)).toHaveAttribute('data-status', 'running');
    await expect(card(page).getByTestId('timer-time')).toHaveText(/^(1:00:00|59:5\d)$/);
    // URL からは消える（再読み込みで二重に作らない）
    expect(new URL(page.url()).search).toBe('');
    await page.locator('#until').fill('14:30');
    await page.getByRole('button', { name: 'この時刻まで数える' }).click();
    await expect(card(page).getByTestId('timer-time')).toHaveText(/^(30:00|29:5\d)$/);
  });

  test('キーボード: Space で開始・停止、R でリセット、F で全画面、Esc で閉じる、数字で画面切り替え、? で一覧', async ({ page }) => {
    await setup(page, '5fun/');
    await page.locator('body').click({ position: { x: 2, y: 2 } });
    await page.keyboard.press(' ');
    await page.clock.runFor(2000);
    await expect(card(page)).toHaveAttribute('data-status', 'running');
    await page.keyboard.press(' ');
    await expect(card(page)).toHaveAttribute('data-status', 'paused');
    await page.keyboard.press('r');
    await expect(card(page)).toHaveAttribute('data-status', 'idle');
    await page.keyboard.press('f');
    await expect(page.getByTestId('big')).toBeVisible();
    await expect(page.getByTestId('big-time')).toHaveText('05:00');
    await page.keyboard.press('Escape');
    await expect(page.getByTestId('big')).toHaveCount(0);
    await page.keyboard.press('2');
    await expect(page.getByRole('tab', { name: 'ストップウォッチ' })).toHaveAttribute('aria-selected', 'true');
    await page.keyboard.press('?');
    await expect(page.getByRole('dialog', { name: 'キーボード操作' })).toBeVisible();
    await page.keyboard.press('Escape');
    await expect(page.getByRole('dialog')).toHaveCount(0);
  });
});

test('ストップウォッチ: ラップ・スプリット・最速・保存・CSV', async ({ page }) => {
  await setup(page, 'stopwatch/');
  await page.getByTestId('sw-toggle').click();
  await page.clock.runFor(10_000);
  await page.getByTestId('sw-lap').click();
  await page.clock.runFor(5_000);
  await page.getByTestId('sw-lap').click();
  await page.clock.runFor(7_250);
  await page.getByTestId('sw-toggle').click();
  await expect(page.getByTestId('sw-time')).toHaveText('00:22.25');
  const rows = page.getByTestId('laps').locator('tbody tr');
  await expect(rows).toHaveCount(2);
  await expect(rows.nth(0)).toContainText('00:05.00');
  await expect(rows.nth(0)).toContainText('最速');
  await expect(rows.nth(1)).toContainText('00:10.00');
  await expect(rows.nth(1)).toContainText('最遅');
  await page.locator('#rec-name').fill('朝ラン');
  await page.getByTestId('sw-save').click();
  await expect(page.getByTestId('records')).toContainText('朝ラン');
  const dl = page.waitForEvent('download');
  await page.getByTestId('sw-csv').click();
  const file = await dl;
  expect(file.suggestedFilename()).toBe('tokei-stopwatch.csv');
  const text = (await (await file.createReadStream()).toArray()).join('');
  expect(text).toContain('記録,日時,周,ラップ（秒）,スプリット（秒）');
  expect(text).toContain('朝ラン,2026-12-01 14:00,3,7.25,22.25');
  // リセット
  await page.getByTestId('sw-lap').click();
  await expect(page.getByTestId('sw-time')).toHaveText('00:00.00');
});

test('インターバル（タバタ式）: 準備→運動→休憩の切り替え、合図の音、完了', async ({ page }) => {
  await setup(page, 'interval/');
  const d = page.getByTestId('iv-display');
  await expect(d).toHaveAttribute('data-phase', 'ready');
  await expect(page.getByTestId('iv-total')).toContainText('4分');
  await page.getByTestId('iv-toggle').click();
  await expect(d).toHaveAttribute('data-phase', 'prep');
  await page.clock.runFor(10_000);
  await expect(d).toHaveAttribute('data-phase', 'work');
  await expect(page.getByTestId('iv-time')).toHaveText('00:20');
  await expect(page.getByTestId('iv-round')).toHaveText('1 / 8 回目');
  await page.clock.runFor(20_000);
  await expect(d).toHaveAttribute('data-phase', 'rest');
  await page.clock.runFor(10_000);
  await expect(d).toHaveAttribute('data-phase', 'work');
  await expect(page.getByTestId('iv-round')).toHaveText('2 / 8 回目');
  // 次へ（休憩に飛ばす）
  await page.getByRole('button', { name: '次へ' }).click();
  await expect(d).toHaveAttribute('data-phase', 'rest');
  await page.clock.runFor(200_000);
  await expect(d).toHaveAttribute('data-phase', 'done');
  const keys = await sounds(page);
  expect(keys.some((k) => k.startsWith('iv:') && k.includes(':pip:'))).toBe(true);
  expect(keys.some((k) => k.startsWith('iv:') && k.includes(':work:'))).toBe(true);
  expect(keys.some((k) => k.startsWith('iv:') && k.includes(':finish:'))).toBe(true);
  // ポモドーロに切り替え
  await page.getByRole('radio', { name: /ポモドーロ/ }).click();
  await expect(page.getByTestId('iv-total')).toContainText('2時間10分');
  await page.getByTestId('iv-toggle').click();
  await expect(d).toHaveAttribute('data-phase', 'work');
  await expect(d.locator('.iv-phase')).toHaveText('集中');
});

test('プレゼン: 黄→赤→超過、ベル、全画面（広告なし）', async ({ page }) => {
  await setup(page, 'presentation/');
  const d = page.getByTestId('pres-display');
  await expect(page.getByTestId('pres-time')).toHaveText('10:00');
  await page.getByTestId('pres-big').click();
  const big = page.getByTestId('big');
  await expect(big).toBeVisible();
  await expect(page.locator('.ad-slot')).toHaveCount(0);
  await big.getByTestId('big-main').click();
  await page.clock.runFor(7 * 60_000);
  await expect(big.getByTestId('pres-display')).toHaveAttribute('data-phase', 'yellow');
  await page.clock.runFor(2 * 60_000);
  await expect(big.getByTestId('pres-display')).toHaveAttribute('data-phase', 'red');
  await page.clock.runFor(65_000);
  await expect(big.getByTestId('pres-display')).toHaveAttribute('data-phase', 'over');
  await expect(big.getByTestId('pres-time')).toHaveText('+00:05');
  const keys = await sounds(page);
  for (const k of ['yellow', 'oneMin', 'end']) expect(keys.some((x) => x.startsWith('p:') && x.endsWith(k))).toBe(true);
  await big.getByTestId('big-close').click();
  await expect(big).toHaveCount(0);
  await expect(d).toHaveAttribute('data-phase', 'over');
  // 配色
  await page.locator('#pres-scheme').selectOption('board');
  await page.getByRole('button', { name: 'リセット' }).click();
  await expect(d).toHaveClass(/scheme-board/);
  await expect(d).toHaveAttribute('data-phase', 'normal');
});

test('時計: 世界時計の時差・日付、都市の追加、時報', async ({ page }) => {
  await setup(page, 'world-clock/', new Date('2026-12-01T12:00:00+09:00'));
  await expect(page.getByTestId('tz-note')).toContainText('日本標準時');
  const ny = page.locator('[data-city=newyork]');
  await expect(ny.locator('.world-hm')).toHaveText('22:00');
  await expect(ny.locator('.world-day')).toHaveText('11/30（前日）');
  await expect(ny.getByTestId('world-diff')).toHaveText('−14時間');
  await expect(page.locator('[data-city=sydney]').getByTestId('world-diff')).toHaveText('+2時間');
  await page.locator('#city-add').selectOption('kathmandu');
  await page.getByRole('button', { name: '追加', exact: true }).click();
  await expect(page.locator('[data-city=kathmandu]').getByTestId('world-diff')).toHaveText('−3時間15分');
  await page.locator('[data-city=london]').getByRole('button', { name: 'ロンドンを削除' }).click();
  await expect(page.locator('[data-city=london]')).toHaveCount(0);
  // 時報（1 分ごと）
  await page.getByTestId('chime-every').selectOption('1');
  await expect(page.getByTestId('next-chime')).toContainText('12:01');
  await expect(page.getByTestId('next-chime')).toContainText('午後0時1分をお知らせします');
  await page.clock.runFor(61_000);
  const keys = await sounds(page);
  expect(keys.some((k) => k.startsWith('j:') && k.split('#')[0].endsWith(':0'))).toBe(true);
  // 全画面の時計
  await page.getByRole('button', { name: '全画面の時計' }).click();
  await expect(page.getByTestId('big').getByTestId('big-clock')).toContainText('12:01');
});

test('共有 URL: コピーした URL を別の人が開くと同じ設定（外部通信 0 件）', async ({ browser }) => {
  const ctx = await browser.newContext({ permissions: ['clipboard-read', 'clipboard-write'] });
  const page = await ctx.newPage();
  await setup(page);
  await page.getByLabel('タイマーの時間（分）').fill('1');
  await page.getByLabel('タイマーの時間（秒）').fill('30');
  await page.locator('#new-name').fill('カップ麺');
  await page.locator('#new-sound').selectOption('bell');
  await page.getByRole('button', { name: '追加だけする' }).click();
  await card(page).getByRole('button', { name: '共有' }).click();
  await expect(page.getByRole('status')).toContainText('共有 URL をコピーしました');
  const url = await page.evaluate(() => navigator.clipboard.readText());
  expect(url).toMatch(/\/bosai_site\/tokei\/\?t=1m30s&n=%E3%82%AB.*&s=bell$/);
  await ctx.close();

  const ctx2 = await browser.newContext();
  const ext: string[] = [];
  watchExternal(ctx2, ext);
  const p2 = await ctx2.newPage();
  await p2.goto(url);
  await expect(card(p2).getByRole('heading')).toHaveText('カップ麺');
  await expect(card(p2).getByTestId('timer-time')).toHaveText('01:30');
  await card(p2).getByTestId('timer-toggle').click();
  // 他の画面の共有
  for (const [q, check] of [
    ['?v=pres&t=15m&y=5m&rd=1m&s=projector', async () => expect(p2.getByTestId('pres-time')).toHaveText('15:00')],
    ['?v=iv&w=40s&r=20s&x=6&p=0', async () => expect(p2.getByTestId('iv-total')).toContainText('5分40秒')],
    ['?v=world&c=london,dubai', async () => expect(p2.locator('.world-row')).toHaveCount(2)],
    ['?v=sw', async () => expect(p2.getByTestId('sw-time')).toBeVisible()],
  ] as const) {
    await p2.goto(q);
    await check();
  }
  expect(ext).toEqual([]);
  await ctx2.close();
});

test('設定: ダークモード・音のテスト・データの削除', async ({ page }) => {
  await setup(page);
  await tab(page, '設定');
  await page.getByRole('radio', { name: 'ダーク' }).click();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await page.getByTestId('sound-test').click();
  expect(await sounds(page)).toContain('test');
  await page.locator('#set-len').selectOption('0');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
  await expect(page.locator('#set-len')).toHaveValue('0');
  await page.getByRole('button', { name: 'すべてのデータを消す' }).click();
  await page.getByRole('button', { name: '本当にすべて消す' }).click();
  await expect(page.locator('html')).not.toHaveAttribute('data-theme', 'dark');
});

test('全画面・全ランディングで外部通信 0 件、横にはみ出さない', async ({ page }) => {
  const ext: string[] = [];
  watchExternal(page, ext);
  for (const p of ['./', '3pun/', 'kitchen/', 'stopwatch/', 'interval/', 'pomodoro/', 'presentation/', 'jikan-gire/', 'world-clock/', 'jihou/', 'clock/', 'countdown/', 'terms/', 'privacy/']) {
    await page.goto(p);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over, p).toBeLessThanOrEqual(0);
  }
  await page.goto('./');
  for (const v of ['タイマー', 'ストップウォッチ', 'インターバル', 'プレゼン', '時計', '設定']) {
    await tab(page, v);
    const over = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(over, v).toBeLessThanOrEqual(0);
  }
  expect(ext).toEqual([]);
});
