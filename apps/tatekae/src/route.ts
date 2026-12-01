/** 画面の切り替えはクエリ（?g=…&t=…&e=…）で行う。#ハッシュは共有データ用に空けておく */
export type Tab = 'records' | 'settle' | 'stats' | 'settings';
export type Route =
  | { view: 'home' }
  | { view: 'group'; groupId: string; tab: Tab }
  | { view: 'expense'; groupId: string; expenseId: string | 'new' };

const TABS: Tab[] = ['records', 'settle', 'stats', 'settings'];

export function parseRoute(search: string): Route {
  const q = new URLSearchParams(search);
  const g = q.get('g');
  if (!g) return { view: 'home' };
  const e = q.get('e');
  if (e) return { view: 'expense', groupId: g, expenseId: e };
  const t = q.get('t') as Tab | null;
  return { view: 'group', groupId: g, tab: t && TABS.includes(t) ? t : 'records' };
}

export function routeToSearch(r: Route): string {
  if (r.view === 'home') return '';
  const q = new URLSearchParams({ g: r.groupId });
  if (r.view === 'group' && r.tab !== 'records') q.set('t', r.tab);
  if (r.view === 'expense') q.set('e', r.expenseId);
  return `?${q.toString()}`;
}
