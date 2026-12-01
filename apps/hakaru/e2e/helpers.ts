import type { BrowserContext, Page } from '@playwright/test';

/** 外部（localhost 以外）への通信を記録する */
export function watchExternal(ctx: BrowserContext | Page, list: string[]) {
  ctx.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith('http://localhost') && !u.startsWith('data:') && !u.startsWith('blob:')) list.push(u);
  });
}

export const tab = (page: Page, name: string) => page.getByRole('tab', { name: new RegExp(name) }).click();
