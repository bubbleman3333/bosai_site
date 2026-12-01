import { safe } from './storage';

export interface HistoryEntry {
  typeId: string;
  counts: Record<string, number>;
  at: number;
}

export const HISTORY_MAX = 20;

function isEntry(v: unknown): v is HistoryEntry {
  if (!v || typeof v !== 'object') return false;
  const e = v as HistoryEntry;
  return (
    typeof e.typeId === 'string' &&
    typeof e.at === 'number' &&
    !!e.counts &&
    typeof e.counts === 'object' &&
    Object.values(e.counts).every((n) => typeof n === 'number')
  );
}

/** 保存された文字列を読む。壊れた JSON・壊れた要素は無視する */
export function parseHistory(raw: string | null | undefined): HistoryEntry[] {
  if (!raw) return [];
  try {
    const v = JSON.parse(raw);
    return Array.isArray(v) ? v.filter(isEntry) : [];
  } catch {
    return [];
  }
}

/** 末尾に追加し、最大 20 件（古い順に捨てる） */
export function appendHistory(list: HistoryEntry[], entry: HistoryEntry, max = HISTORY_MAX): HistoryEntry[] {
  return [...list, entry].slice(-max);
}

export function loadHistory(key: string): HistoryEntry[] {
  return safe(() => parseHistory(localStorage.getItem(key)), []);
}

export function addHistory(key: string, entry: HistoryEntry): HistoryEntry[] {
  const next = appendHistory(loadHistory(key), entry);
  safe(() => localStorage.setItem(key, JSON.stringify(next)), undefined);
  return next;
}

export function clearHistory(key: string): void {
  safe(() => localStorage.removeItem(key), undefined);
}

export function percentsOf(counts: Record<string, number>, keys: readonly string[]): Record<string, number> {
  const total = keys.reduce((s, k) => s + (counts[k] ?? 0), 0) || 1;
  return Object.fromEntries(keys.map((k) => [k, Math.round(((counts[k] ?? 0) / total) * 100)]));
}

/** 前回とのちがい（% ポイント）。0 は除き、変化の大きい順 */
export function diffPercents(
  prev: Record<string, number>,
  cur: Record<string, number>,
  keys: readonly string[],
): { key: string; delta: number }[] {
  const p = percentsOf(prev, keys);
  const c = percentsOf(cur, keys);
  return keys
    .map((key) => ({ key, delta: c[key] - p[key] }))
    .filter((d) => d.delta !== 0)
    .sort((a, b) => Math.abs(b.delta) - Math.abs(a.delta) || keys.indexOf(a.key) - keys.indexOf(b.key));
}
