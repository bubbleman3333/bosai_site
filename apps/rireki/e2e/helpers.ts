import type { BrowserContext, Page } from '@playwright/test';

/** 外部（localhost 以外）への通信を記録する */
export function watchExternal(ctx: BrowserContext | Page, list: string[]) {
  ctx.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith('http://localhost') && !u.startsWith('data:') && !u.startsWith('blob:')) list.push(u);
  });
}

/** テストの基準日時（2026/12/11 10:00 日本時間） */
export const NOW = new Date('2026-12-11T10:00:00+09:00');

export const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: true }).click();

/** 保存されたデータ（自動保存は入力の 400ms 後） */
export async function stored(page: Page) {
  await page.waitForTimeout(700);
  return page.evaluate(() => JSON.parse(localStorage.getItem('rireki:v1') ?? 'null'));
}

export const field = (page: Page, f: string) => page.locator(`#app [data-field="${f}"]`).first();

/** 基本情報を入れる */
export async function fillBasic(page: Page) {
  await field(page, 'name').fill('山田 花子');
  await field(page, 'kana').fill('やまだ はなこ');
  await field(page, 'birth').fill('2001-03-15');
  await field(page, 'zip').fill('100-0001');
  await field(page, 'address').fill('東京都千代田区千代田 1-1 サンプルマンション 101 号室');
  await field(page, 'phone').fill('090-1234-5678');
  await field(page, 'email').fill('hanako@example.com');
}

/** 小さな PNG（横長 400×300、顔の位置に丸） */
export async function samplePng(page: Page): Promise<Buffer> {
  const url = await page.evaluate(() => {
    const c = document.createElement('canvas');
    c.width = 400;
    c.height = 300;
    const x = c.getContext('2d')!;
    x.fillStyle = '#9ecbe8';
    x.fillRect(0, 0, 400, 300);
    x.fillStyle = '#f2c9a0';
    x.beginPath();
    x.arc(200, 120, 60, 0, Math.PI * 2);
    x.fill();
    x.fillStyle = '#223';
    x.fillRect(120, 200, 160, 100);
    return c.toDataURL('image/png');
  });
  return Buffer.from(url.split(',')[1], 'base64');
}
