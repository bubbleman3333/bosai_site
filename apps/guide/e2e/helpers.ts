import type { Page } from '@playwright/test';
import { readdirSync } from 'node:fs';
import { resolve } from 'node:path';

/** このサーバー（localhost）以外へのリクエストを集める */
export function watchExternal(page: Page): string[] {
  const out: string[] = [];
  page.on('request', (r) => {
    const u = r.url();
    if (!u.startsWith('http://localhost:') && !u.startsWith('data:') && !u.startsWith('blob:')) out.push(u);
  });
  return out;
}

export const SLUGS = readdirSync(resolve(import.meta.dirname, '../content/articles'))
  .filter((f) => f.endsWith('.md'))
  .map((f) => f.slice(0, -3))
  .sort();

export const CATEGORY_PATHS = ['category/okane/', 'category/shigoto/', 'category/bunsho/', 'category/keisan/', 'category/gazou-pdf/', 'category/kurashi/', 'category/desktop/'];
