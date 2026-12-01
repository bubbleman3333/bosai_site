/** 端末内（localStorage）への保存。読めないときは空として扱う */
import { safeStorage } from './plan.ts';
import type { Group } from './types.ts';

export const STORAGE_KEY = 'tatekae:groups:v1';

export function loadGroups(storage: Pick<Storage, 'getItem'> | null = safeStorage()): Group[] {
  try {
    const raw = storage?.getItem(STORAGE_KEY);
    if (!raw) return [];
    const data = JSON.parse(raw) as { groups?: unknown };
    return Array.isArray(data.groups) ? (data.groups as Group[]).filter((g) => g && typeof g.id === 'string' && Array.isArray(g.members)) : [];
  } catch {
    return [];
  }
}

/** 保存できなければ false（容量不足やプライベートモード） */
export function saveGroups(groups: Group[], storage: Pick<Storage, 'setItem'> | null = safeStorage()): boolean {
  try {
    if (!storage) return false;
    storage.setItem(STORAGE_KEY, JSON.stringify({ groups }));
    return true;
  } catch {
    return false;
  }
}
