/** 画面の切り替えはクエリ（?v=…&id=…&t=…）で行う。#ハッシュは共有データ（#e= / #a=）用に空けておく */
export type Tab = 'share' | 'import' | 'tally' | 'people' | 'decide';
export const TABS: Tab[] = ['share', 'import', 'tally', 'people', 'decide'];

export type Route =
  | { view: 'home' }
  | { view: 'new'; tpl?: string; from?: string }
  | { view: 'edit'; id: string }
  | { view: 'event'; id: string; tab: Tab }
  | { view: 'mine'; id: string };

export function parseRoute(search: string): Route {
  const q = new URLSearchParams(search);
  const v = q.get('v');
  const id = q.get('id') ?? '';
  if (v === 'new') return { view: 'new', tpl: q.get('tpl') ?? undefined };
  if (v === 'edit' && id) return { view: 'edit', id };
  if (v === 'mine' && id) return { view: 'mine', id };
  if (v === 'ev' && id) {
    const t = q.get('t') as Tab | null;
    return { view: 'event', id, tab: t && TABS.includes(t) ? t : 'share' };
  }
  return { view: 'home' };
}

export function routeToSearch(r: Route): string {
  switch (r.view) {
    case 'home':
      return '';
    case 'new':
      return r.tpl ? `?v=new&tpl=${encodeURIComponent(r.tpl)}` : '?v=new';
    case 'edit':
      return `?v=edit&id=${r.id}`;
    case 'mine':
      return `?v=mine&id=${r.id}`;
    case 'event':
      return `?v=ev&id=${r.id}${r.tab !== 'share' ? `&t=${r.tab}` : ''}`;
  }
}
