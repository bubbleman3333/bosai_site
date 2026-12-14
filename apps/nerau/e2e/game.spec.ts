import { expect, test, type Page } from '@playwright/test';
import { open, play, start, state, tab, watchExternal } from './helpers.ts';

// ゲーム本体の通し確認。GPU のない環境ではソフトウェア描画になり、とても遅いので、時間に余裕を持たせる
test.describe.configure({ mode: 'serial' });

type Hook = { clearWave: () => void; hurt: (n: number) => void; setInput: (o: Record<string, unknown> | null) => void };
const hook = (page: Page, fn: (h: Hook) => void) => page.evaluate(`(${fn.toString()})(window.__nerau)`);

test('プレイ → 出撃 → 撃つ → 強化を選ぶ → ポーズ → 力尽きる → 記録が残る。外部通信は 0', async ({ page }) => {
  test.setTimeout(300_000);
  const external: string[] = [];
  const errors: string[] = [];
  watchExternal(page, external);
  page.on('pageerror', (e) => errors.push(e.message));
  await open(page);
  await play(page);
  // うしろのページは操作できない
  await expect(page.locator('main')).toHaveAttribute('inert', '');
  await expect(page.locator('html')).toHaveClass(/nr-playing/);
  expect((await state(page)).scene).toBe('title');

  await page.getByRole('radio', { name: 'やさしい' }).click();
  await start(page);
  let s = await state(page);
  expect(s.wave).toBe(1);
  expect(s.hp).toBe(100);
  expect(s.audio).not.toBe('none');

  // 撃つ
  await hook(page, (h) => h.setInput({ fire: true }));
  await expect.poll(async () => (await state(page)).shots, { timeout: 60_000 }).toBeGreaterThan(2);
  await hook(page, (h) => h.setInput(null));

  // ウェーブを終わらせると、強化カードが 3 枚出る
  await hook(page, (h) => h.clearWave());
  const choose = page.getByRole('dialog', { name: '強化の選択' });
  await expect(choose).toBeVisible({ timeout: 120_000 });
  await expect(choose.locator('.nr-card')).toHaveCount(3);
  await expect.poll(async () => {
    await choose.locator('.nr-card').first().click();
    return (await state(page)).scene;
  }, { timeout: 60_000 }).toBe('play');
  await page.waitForFunction(() => (window as unknown as { __nerau: { state: () => { phase: string; wave: number } } }).__nerau.state().wave === 2, null, { timeout: 120_000 });

  // ポーズと設定
  await page.keyboard.press('KeyP');
  const pause = page.getByRole('dialog', { name: 'ポーズメニュー' });
  await expect(pause).toBeVisible();
  await pause.getByRole('button', { name: '設定' }).click();
  const settings = page.getByRole('dialog', { name: '設定' });
  await settings.getByLabel('画質').selectOption('low');
  await settings.getByLabel('光と揺れをひかえる（点滅・画面の揺れを弱く）').check();
  await settings.getByRole('button', { name: 'もどる' }).click();
  await pause.getByRole('button', { name: 'つづける' }).click();
  await expect.poll(async () => (await state(page)).scene).toBe('play');
  expect(await page.evaluate(() => JSON.parse(localStorage.getItem('nerau:settings')!))).toMatchObject({ quality: 'low', reduceFlash: true, difficulty: 'easy' });

  // 力尽きると結果が出て、記録が残る
  await hook(page, (h) => {
    h.hurt(9999);
    h.hurt(9999);
  });
  const over = page.getByRole('dialog', { name: '結果' });
  await expect(over).toBeVisible({ timeout: 120_000 });
  await expect(over).toContainText('ウェーブ 2 で力尽きた');
  await over.getByRole('button', { name: 'タイトルへもどる' }).click();
  await page.getByRole('button', { name: 'ページにもどる' }).click();

  // ページにもどると、ゲームは片づけられ、記録のタブに結果が出る
  await expect(page.locator('.nr-root')).toHaveCount(0);
  await expect(page.locator('main')).not.toHaveAttribute('inert', '');
  await expect(page.locator('html')).not.toHaveClass(/nr-playing/);
  await expect(page.getByRole('button', { name: 'プレイする' })).toBeEnabled();
  await tab(page, '記録');
  await expect(page.locator('tr[data-difficulty="easy"]')).toContainText('ウェーブ 2');
  await expect(page.locator('.rec-total')).toContainText('1');
  await page.getByRole('button', { name: '記録を消す' }).click();
  await page.getByRole('button', { name: '消す', exact: true }).click();
  await expect(page.locator('.rec-empty')).toBeVisible();

  expect(errors).toEqual([]);
  expect(external).toEqual([]);
});

test('ブラウザの「戻る」でゲームだけが閉じ、もう一度プレイできる', async ({ page }) => {
  test.setTimeout(180_000);
  await open(page, 'buki/');
  await play(page);
  await page.goBack();
  await expect(page.locator('.nr-root')).toHaveCount(0);
  await expect(page).toHaveURL(/\/buki\/$/);
  await expect(page.getByRole('tab', { name: '武器', exact: true })).toHaveAttribute('aria-selected', 'true');
  await play(page);
  await expect(page.locator('.nr-root')).toHaveCount(1);
});

test('タッチ操作: 画面のボタンが出て、Ⅱ でポーズできる', async ({ page, hasTouch }) => {
  test.skip(!hasTouch, 'タッチ画面のプロジェクトだけ');
  test.setTimeout(180_000);
  await open(page, 'sumaho/');
  await page.getByRole('button', { name: 'プレイする' }).tap();
  await expect(page.getByRole('dialog', { name: 'タイトルメニュー' })).toBeVisible({ timeout: 60_000 });
  await page.getByRole('button', { name: '出撃する' }).tap();
  await page.waitForFunction(() => (window as unknown as { __nerau: { state: () => { phase: string } } }).__nerau.state().phase === 'fight', null, { timeout: 90_000 });
  expect((await state(page)).touch).toBe(true);
  for (const name of ['撃つ', 'ジャンプ', 'ダッシュ', 'リロード', '武器を切りかえる', 'オーバードライブ', 'のぞきこむ']) await expect(page.getByRole('button', { name, exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'ポーズ', exact: true }).tap();
  await expect(page.getByRole('dialog', { name: 'ポーズメニュー' })).toBeVisible();
});
