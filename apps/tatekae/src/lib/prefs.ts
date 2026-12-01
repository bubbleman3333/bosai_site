/** 端末ごとの表示設定（壊れても動くように try で包む） */
import { safeStorage } from './plan.ts';

export type Theme = 'auto' | 'light' | 'dark';
const THEME_KEY = 'tatekae:theme';
const GUIDE_KEY = 'tatekae:guide-done';

function get(key: string): string | null {
  try {
    return safeStorage()?.getItem(key) ?? null;
  } catch {
    return null;
  }
}
function set(key: string, value: string | null) {
  try {
    const s = safeStorage();
    if (!s) return;
    if (value === null) s.removeItem(key);
    else s.setItem(key, value);
  } catch {
    /* 保存できなくても動かす */
  }
}

export function getTheme(): Theme {
  const t = get(THEME_KEY);
  return t === 'light' || t === 'dark' ? t : 'auto';
}

export function setTheme(t: Theme) {
  set(THEME_KEY, t === 'auto' ? null : t);
  if (t === 'auto') delete document.documentElement.dataset.theme;
  else document.documentElement.dataset.theme = t;
}

export const guideDone = () => get(GUIDE_KEY) === '1';
export const markGuideDone = () => set(GUIDE_KEY, '1');
