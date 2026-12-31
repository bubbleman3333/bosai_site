import { expect, test, type Page } from '@playwright/test';
import { open, watchExternal } from './helpers.ts';

const at = (page: Page) => page.locator('.gs').evaluate((e) => [(e as HTMLElement).dataset.beat, (e as HTMLElement).dataset.phase]);
const step = async (page: Page, i = 0) => page.locator((await at(page))[1] === 'beat' ? `.gs-pick [data-i="${i}"]` : '.gs-next').click();

test('ストーリー: 選ぶ・次への 2 つだけで 1 年を走りきる。3D の画面が消えない。外部通信なし', async ({ page }) => {
  test.setTimeout(120_000);
  const external: string[] = [];
  const bad: string[] = [];
  watchExternal(page, external);
  page.on('pageerror', (e) => bad.push(e.message));
  page.on('console', (m) => /WebGL contexts|CONTEXT_LOST/.test(m.text()) && bad.push(m.text()));
  await open(page);
  await page.getByTestId('play').click();
  let clicks = 0;
  for (; clicks < 100 && !(await page.locator('.gs-end').count()); clicks++) {
    await step(page);
    if (clicks % 6 === 0 && (await page.locator('.gb-canvas').count())) {
      expect(await page.locator('.gb-canvas').evaluate((c) => (c as HTMLCanvasElement).getContext('webgl2')!.isContextLost())).toBe(false);
      expect(await page.evaluate(() => document.querySelector('.gs-stage')!.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
    }
  }
  expect(clicks).toBeLessThanOrEqual(85);
  await expect(page.locator('.gs-end')).toContainText('単価が見える会社へ');
  await expect(page.locator('.gs-end')).toContainText('あなたの仕事に払われたお金');
  await page.getByRole('button', { name: 'ページにもどる' }).click();
  await page.getByRole('tab', { name: '記録' }).click();
  await expect(page.locator('#panel')).toContainText('1 / 6（単価が見える会社へ）');
  expect(external).toEqual([]);
  expect(bad).toEqual([]);
});

test('ストーリー: 時間切れは「言えなかった」になる。メニュー中は止まり、制限はオフにできる。つづきから再開できる', async ({ page }) => {
  // 時計を早送りするので、描画の重い 3D は使わない
  await page.addInitScript(() => localStorage.getItem('genba:settings') ?? localStorage.setItem('genba:settings', JSON.stringify({ flat: true })));
  await page.clock.install();
  await open(page);
  await page.getByTestId('play').click();
  await step(page);
  await step(page);
  expect(await at(page)).toEqual(['keireki', 'beat']);
  await page.getByRole('button', { name: 'メニュー' }).click();
  await page.clock.runFor(60_000);
  expect(await at(page)).toEqual(['keireki', 'beat']);
  await page.getByRole('button', { name: 'つづける' }).click();
  await page.clock.runFor(40_000);
  await expect(page.locator('.gs-out')).toContainText('何も言えないうちに');
  await page.getByRole('button', { name: 'メニュー' }).click();
  await page.getByLabel(/時間に制限/).uncheck();
  await page.getByRole('button', { name: '中断してページにもどる' }).click();
  await expect(page.locator('.gb-root')).toHaveCount(0);
  await expect(page.getByTestId('play')).toHaveText('つづきから遊ぶ');
  await page.getByTestId('play').click();
  expect(await at(page)).toEqual(['keireki', 'out']);
  await step(page);
  await step(page);
  await step(page);
  await expect(page.locator('.gs[data-beat=mendan]')).toBeVisible();
  await expect(page.locator('.gs-time')).toHaveCount(0);
});
