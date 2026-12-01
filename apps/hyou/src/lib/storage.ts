/** この端末のブラウザに残すもの（設定・レシピ）。表の中身は保存しない */
import type { Step } from './ops.ts';

export const KEYS = { settings: 'hyou:v1:settings', recipes: 'hyou:v1:recipes' };

export type Theme = 'auto' | 'light' | 'dark';
export type Settings = { theme: Theme; header: boolean };
export const DEFAULT_SETTINGS: Settings = { theme: 'auto', header: true };

export type Recipe = { id: string; name: string; steps: Step[]; at: number };

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}
function write(key: string, v: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(v));
  } catch {
    /* 保存できなくても動かす */
  }
}

export function loadSettings(): Settings {
  const s = read<Partial<Settings>>(KEYS.settings, {});
  return {
    theme: s.theme === 'light' || s.theme === 'dark' ? s.theme : 'auto',
    header: s.header !== false,
  };
}
export const saveSettings = (s: Settings) => write(KEYS.settings, s);

export function loadRecipes(): Recipe[] {
  const r = read<unknown>(KEYS.recipes, []);
  if (!Array.isArray(r)) return [];
  return r.filter((x): x is Recipe => !!x && typeof x === 'object' && typeof (x as Recipe).name === 'string' && Array.isArray((x as Recipe).steps));
}
export const saveRecipes = (r: Recipe[]) => write(KEYS.recipes, r);

/** レシピを JSON の文字にして共有・取り込みする */
export function recipeToText(r: Recipe): string {
  return JSON.stringify({ hyouRecipe: 1, name: r.name, steps: r.steps });
}
export function recipeFromText(text: string): Recipe {
  let v: unknown;
  try {
    v = JSON.parse(text.trim());
  } catch {
    throw new Error('レシピの形式ではありません（JSON として読めません）');
  }
  const o = v as { hyouRecipe?: number; name?: string; steps?: unknown };
  if (!o || o.hyouRecipe !== 1 || !Array.isArray(o.steps) || !o.steps.every((s) => s && typeof s === 'object' && typeof (s as Step).op === 'string'))
    throw new Error('Hyou のレシピの形式ではありません');
  return { id: `r${Date.now().toString(36)}`, name: String(o.name ?? '取り込んだレシピ').slice(0, 60), steps: o.steps as Step[], at: Date.now() };
}
