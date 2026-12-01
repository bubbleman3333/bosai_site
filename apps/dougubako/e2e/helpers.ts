import type { Page } from '@playwright/test';

/** このサーバー（localhost）以外へのリクエストを集める */
export function watchExternal(page: Page): string[] {
  const out: string[] = [];
  page.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith('http://localhost:') && !u.startsWith('data:') && !u.startsWith('blob:')) out.push(u);
  });
  return out;
}

export const CATEGORY_PATHS = ['bunsho/', 'keisan/', 'gazou-pdf/', 'okane/', 'shigoto/', 'kurashi/', 'desktop/'];
export const ALL_PATHS = ['', ...CATEGORY_PATHS, 'terms/', 'privacy/'];
