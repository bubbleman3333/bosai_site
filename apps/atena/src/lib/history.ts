/** 元に戻す・やり直す（住所録と差出人の変更を 100 回まで） */
export type History<T> = { past: T[]; future: T[] };
export const LIMIT = 100;

export function record<T>(h: History<T>, prev: T): History<T> {
  return { past: [...h.past, prev].slice(-LIMIT), future: [] };
}
export function undo<T>(h: History<T>, cur: T): { h: History<T>; value: T } | null {
  if (!h.past.length) return null;
  const value = h.past[h.past.length - 1];
  return { h: { past: h.past.slice(0, -1), future: [cur, ...h.future] }, value };
}
export function redo<T>(h: History<T>, cur: T): { h: History<T>; value: T } | null {
  if (!h.future.length) return null;
  return { h: { past: [...h.past, cur], future: h.future.slice(1) }, value: h.future[0] };
}
