import { isPlatformId } from './platforms';
import { historyLimit } from './plan';
import type { HistoryEntry, Plan } from './types';

const NUM_KEYS = [
  'price',
  'cost',
  'shipping',
  'otherCost',
  'fee',
  'payout',
  'profit',
  'marginPermille',
] as const;

function isEntry(v: unknown): v is HistoryEntry {
  if (!v || typeof v !== 'object') return false;
  const e = v as Record<string, unknown>;
  return (
    typeof e.id === 'string' &&
    typeof e.savedAt === 'string' &&
    isPlatformId(e.platform) &&
    typeof e.memo === 'string' &&
    NUM_KEYS.every((k) => typeof e[k] === 'number' && Number.isFinite(e[k]))
  );
}

/** 保存データを読み込むとき、壊れた値は捨てて空配列や有効な行だけにする */
export function normalizeHistory(raw: unknown): HistoryEntry[] {
  if (!Array.isArray(raw)) return [];
  return raw.filter(isEntry);
}

export interface AddResult {
  history: HistoryEntry[];
  /** 上限で古い行が押し出されたか */
  evicted: boolean;
}

/** 先頭（新しい順）に追加し、プランの上限で打ち切る */
export function addHistory(list: unknown, entry: HistoryEntry, plan: Plan): AddResult {
  const next = [entry, ...normalizeHistory(list)];
  const limit = historyLimit(plan);
  if (next.length > limit) return { history: next.slice(0, limit), evicted: true };
  return { history: next, evicted: false };
}

export function removeHistory(list: unknown, id: string): HistoryEntry[] {
  return normalizeHistory(list).filter((e) => e.id !== id);
}

export function newId(): string {
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;
}
