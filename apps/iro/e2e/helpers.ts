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
  await expect(page.getByRole('tablist', { name: 'ツールの種類' })).toBeVisible();
}

export async function tab(page: Page, name: string) {
  const t = page.getByRole('tab', { name, exact: true });
  await t.click();
  await expect(t).toHaveAttribute('aria-selected', 'true');
}

/** いまの色を入力して確定 */
export async function setColor(page: Page, value: string) {
  const i = page.getByLabel('色を入力（HEX・RGB・HSL・CMYK・OKLCH・色名）');
  await i.fill(value);
  await i.press('Enter');
}

export const current = (page: Page) => page.locator('.cbar-hex');

/** テスト用の画像（PNG）をブラウザの canvas で作る: 色を割合で縦に塗り分けたもの */
export async function makePng(page: Page, parts: [string, number][]): Promise<Buffer> {
  const b64 = await page.evaluate((parts) => {
    const c = document.createElement('canvas');
    c.width = 100;
    c.height = 100;
    const g = c.getContext('2d')!;
    let x = 0;
    for (const [hex, share] of parts) {
      g.fillStyle = hex;
      g.fillRect(x, 0, Math.round(share * 100), 100);
      x += Math.round(share * 100);
    }
    return c.toDataURL('image/png').split(',')[1];
  }, parts);
  return Buffer.from(b64, 'base64');
}
