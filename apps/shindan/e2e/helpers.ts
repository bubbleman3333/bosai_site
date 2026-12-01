import { test as base, expect, type Page } from '@playwright/test';
import { QUESTIONS } from '../src/data/questions';
import type { ElementKey } from '../src/data/elements';

export const SITE = 'https://shindan.example.test';

/**
 * 全テスト共通の見張り:
 * - localhost 以外へのリクエストが 0 件（シナリオ 10）
 * - コンソールエラー・ページエラーが 0 件（シナリオ 11）
 */
export const test = base.extend<{ guard: { external: string[]; errors: string[] } }>({
  guard: [
    async ({ page }, use) => {
      const external: string[] = [];
      const errors: string[] = [];
      page.on('request', (r) => {
        const u = new URL(r.url());
        if (!['localhost', '127.0.0.1'].includes(u.hostname) && !u.protocol.startsWith('data') && u.protocol !== 'blob:') {
          external.push(r.url());
        }
      });
      page.on('console', (m) => {
        // 404 ステータスのページ読みこみはブラウザが「Failed to load resource」を出すので除く
        if (m.type() === 'error' && !/status of 404/.test(m.text())) errors.push(m.text());
      });
      page.on('pageerror', (e) => errors.push(e.message));
      await use({ external, errors });
      expect(external, '外部ホストへのリクエスト').toEqual([]);
      expect(errors, 'コンソールエラー').toEqual([]);
    },
    { auto: true },
  ],
});
export { expect };

/** 質問 i（0 始まり）で成分 el の選択肢をクリック */
export async function choose(page: Page, i: number, el: ElementKey) {
  await expect(page.locator('.q-no')).toHaveText(`Q${i + 1}`);
  const text = QUESTIONS[i].choices.find((c) => c.el === el)!.text;
  await page.getByRole('button', { name: text, exact: true }).click();
}

/** トップからスタートして、plan のとおりに 12 問答える */
export async function answerAll(page: Page, plan: ElementKey[], startUrl = '/') {
  await page.goto(startUrl);
  await page.getByRole('button', { name: '診断スタート' }).first().click();
  for (let i = 0; i < plan.length; i++) await choose(page, i, plan[i]);
}

export const plan = (main: ElementKey, sub: ElementKey): ElementKey[] => [...Array(7).fill(main), ...Array(5).fill(sub)];

/** 横スクロールが無いこと */
export async function expectNoHorizontalScroll(page: Page) {
  const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
  expect(r.sw, '横スクロール').toBeLessThanOrEqual(r.cw);
}

/** PNG の幅・高さ（IHDR） */
export function pngSize(buf: Buffer): { width: number; height: number } {
  expect(buf.subarray(1, 4).toString()).toBe('PNG');
  return { width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
}
