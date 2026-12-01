import type { ElementKey } from '../data/elements';
import type { ScoreResult } from './scoring';

export const LAST_KEY = 'shindan:last';
export const PREMIUM_KEY = 'shindan:premium';

export interface SavedResult extends ScoreResult {
  answers: ElementKey[];
  at: number;
}

export function safe<T>(fn: () => T, fallback: T): T {
  try {
    return fn();
  } catch {
    return fallback;
  }
}

export function saveLast(r: SavedResult, key = LAST_KEY): void {
  safe(() => sessionStorage.setItem(key, JSON.stringify(r)), undefined);
}

export function loadLast(key = LAST_KEY): SavedResult | null {
  return safe(() => {
    const raw = sessionStorage.getItem(key);
    if (!raw) return null;
    const v = JSON.parse(raw) as SavedResult;
    if (!v || typeof v.typeId !== 'string' || !v.percents) return null;
    return v;
  }, null);
}

export function isPremiumRegistered(): boolean {
  return safe(() => localStorage.getItem(PREMIUM_KEY) === '1', false);
}

export function setPremiumRegistered(): void {
  safe(() => localStorage.setItem(PREMIUM_KEY, '1'), undefined);
}
