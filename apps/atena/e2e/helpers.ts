import { readFileSync } from 'node:fs';
import type { BrowserContext, Locator, Page } from '@playwright/test';

/** 外部（localhost 以外）への通信を記録する */
export function watchExternal(ctx: BrowserContext | Page, list: string[]) {
  ctx.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith('http://localhost') && !u.startsWith('data:') && !u.startsWith('blob:')) list.push(u);
  });
}

/** ボタンを押して保存されたファイルの中身を返す */
export async function download(page: Page, button: Locator): Promise<{ name: string; bytes: Buffer }> {
  const [d] = await Promise.all([page.waitForEvent('download'), button.click()]);
  return { name: d.suggestedFilename(), bytes: readFileSync((await d.path())!) };
}

/** Shift_JIS のバイト列（Excel の「CSV（コンマ区切り）」と同じ） */
export function sjis(text: string): Buffer {
  const dec = new TextDecoder('shift_jis');
  const map = new Map<string, number[]>();
  for (let b = 0; b < 0x80; b++) map.set(dec.decode(new Uint8Array([b])), [b]);
  for (let l = 0x81; l <= 0xfc; l++) {
    if (l > 0x9f && l < 0xe0) continue;
    for (let t = 0x40; t <= 0xfc; t++) {
      const s = dec.decode(new Uint8Array([l, t]));
      if (!map.has(s)) map.set(s, [l, t]);
    }
  }
  return Buffer.from([...text].flatMap((c) => map.get(c) ?? [0x3f]));
}

export const tab = (page: Page, name: string) => page.getByRole('tab', { name, exact: false }).filter({ hasText: name }).first().click();

/** 1mm の CSS ピクセル（96dpi） */
export const MM = 96 / 25.4;

/** 印刷のときの紙面（#print-root）の n 枚目のページの大きさと、面の位置（mm） */
export async function printBoxes(page: Page, selector = '#print-root .page') {
  return page.evaluate(
    ({ sel, mm }) =>
      [...document.querySelectorAll(sel)].map((p) => {
        const r = p.getBoundingClientRect();
        const cells = [...p.querySelectorAll(':scope > .cell')].map((c) => {
          const b = c.getBoundingClientRect();
          return { x: (b.left - r.left) / mm, y: (b.top - r.top) / mm, w: b.width / mm, h: b.height / mm, text: (c as HTMLElement).innerText.trim() };
        });
        return { w: r.width / mm, h: r.height / mm, cells };
      }),
    { sel: selector, mm: MM },
  );
}

/** 例の住所録を入れる */
export async function addSample(page: Page) {
  await page.getByRole('tab', { name: '住所録' }).click();
  await page.getByRole('button', { name: '例を入れる' }).click();
  await page.getByTestId('contact-count').filter({ hasText: '8 件' }).waitFor();
}
