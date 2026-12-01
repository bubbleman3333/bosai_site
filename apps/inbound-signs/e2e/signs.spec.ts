import { expect, test, type Page } from '@playwright/test';
import { gotoFresh } from './helpers';

const COMBOS = [
  ['A4', 'portrait'],
  ['A4', 'landscape'],
  ['A5', 'portrait'],
  ['A5', 'landscape'],
] as const;

async function setPaper(page: Page, paper: string, orient: string) {
  await page.locator(`input[name=paper][value=${paper}]`).check();
  await page.locator(`input[name=orient][value=${orient}]`).check();
}

/** 掲示物の各行が枠内に収まっているか（はみ出した行の一覧を返す） */
async function overflowingLines(page: Page): Promise<string[]> {
  return page.$$eval('.print-target .sign-sheet .sign-line', (lines) =>
    lines
      .filter((l) => {
        const el = l as HTMLElement;
        const parts = [...el.querySelectorAll<HTMLElement>('.sign-title, .sign-body')];
        return el.scrollHeight > el.clientHeight + 1 || parts.some((p) => p.scrollWidth > p.clientWidth + 1);
      })
      .map((l) => `${(l.closest('.sign-sheet') as HTMLElement).dataset.sign}:${(l as HTMLElement).lang}`),
  );
}

test.describe('掲示物', () => {
  for (const [paper, orient] of COMBOS) {
    test(`全テンプレート × 5 言語が ${paper} ${orient} の枠内に収まる`, async ({ page }) => {
      await gotoFresh(page, '#/signs');
      await setPaper(page, paper, orient);
      const ids = await page.locator('[data-sign-id]').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.signId!));
      expect(ids.length).toBeGreaterThanOrEqual(46);
      const bad: string[] = [];
      for (const id of ids) {
        await page.locator(`[data-sign-id="${id}"]`).click();
        await expect(page.locator('.print-target .sign-line')).toHaveCount(5);
        bad.push(...(await overflowingLines(page)));
      }
      expect(bad).toEqual([]);
    });
  }

  test('変数の入力が全言語に反映される', async ({ page }) => {
    await gotoFresh(page, '#/signs');
    await page.locator('[data-sign-id="last-order"]').click();
    await page.locator('input[data-var=time]').fill('21:30');
    const titles = await page.locator('.print-target .sign-title').allTextContents();
    expect(titles).toHaveLength(5);
    for (const t of titles) expect(t).toContain('21:30');
  });

  test('印刷メディアでは作成画面の UI が表示されない', async ({ page }) => {
    await gotoFresh(page, '#/signs');
    await page.emulateMedia({ media: 'print' });
    await expect(page.locator('.app-header')).toBeHidden();
    await expect(page.locator('.sign-list')).toBeHidden();
    await expect(page.locator('.print-target .sign-sheet')).toBeVisible();
  });

  test('作成画面に要ネイティブ確認・免責・出典がある', async ({ page }) => {
    await gotoFresh(page, '#/signs');
    await expect(page.locator('.machine-note')).toContainText('ネイティブ');
    await expect(page.locator('.app-footer .disclaimer')).toContainText('最終確認は店舗の責任');
    await expect(page.locator('.source-note')).toContainText('2026-11-30');
    expect(await page.locator('.source-note a').count()).toBeGreaterThanOrEqual(1);
  });
});
