import { expect, type BrowserContext, type Page } from '@playwright/test';

/** 外部（localhost 以外）への通信を記録する */
export function watchExternal(ctx: BrowserContext | Page, list: string[]) {
  ctx.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith('http://localhost') && !u.startsWith('data:') && !u.startsWith('blob:')) list.push(u);
  });
}

export async function open(page: Page, path = './') {
  await page.goto(path);
  await expect(page.locator('#app')).toHaveAttribute('data-mounted', '');
  await expect(page.getByRole('tablist', { name: 'ツール' })).toBeVisible();
}

export async function tool(page: Page, name: string) {
  const t = page.getByRole('tab', { name, exact: true });
  await t.click();
  await expect(t).toHaveAttribute('aria-selected', 'true');
}

/** 表示中の結果の値（data-value） */
export async function results(page: Page): Promise<string[]> {
  return page.getByTestId('result').evaluateAll((els) => els.map((e) => (e as HTMLElement).dataset.value ?? ''));
}

/** クリップボードの読み書きを許可する（Chromium） */
export async function allowClipboard(ctx: BrowserContext) {
  await ctx.grantPermissions(['clipboard-read', 'clipboard-write'], { origin: 'http://localhost:4271' });
}

/** すべての結果が re に合うまで待ってから返す（設定を変えた直後の作り直し待ち） */
export async function resultsMatching(page: Page, re: RegExp, count?: number): Promise<string[]> {
  let last: string[] = [];
  await expect
    .poll(async () => {
      last = await results(page);
      return last.length > 0 && (count === undefined || last.length === count) && last.every((v) => re.test(v));
    })
    .toBe(true);
  return last;
}
