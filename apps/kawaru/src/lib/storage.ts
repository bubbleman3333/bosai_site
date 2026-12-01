/** 端末のブラウザ（localStorage）への保存。外部には送らない。読めない・書けないときも画面は動かす */
import { sanitizeStep, type Step } from './ops.ts';
import type { Rule } from './replace.ts';

export const KEYS = {
  settings: 'kawaru:v1:settings',
  state: 'kawaru:v1:state',
  input: 'kawaru:v1:input',
  recipes: 'kawaru:v1:recipes',
  rulesets: 'kawaru:v1:rulesets',
};

export type Theme = 'auto' | 'light' | 'dark';
export type Settings = { theme: Theme; persist: boolean };
export const DEFAULT_SETTINGS: Settings = { theme: 'auto', persist: true };

export type Recipe = { name: string; steps: Step[] };
export type RuleSet = { name: string; rules: Rule[] };
export type SavedState = { steps: Step[]; combine: boolean; cat: string };

export function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (raw === null) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function save(key: string, value: unknown): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    /* 容量いっぱいなどで保存できなくても続ける */
  }
}

export function remove(key: string): void {
  try {
    localStorage.removeItem(key);
  } catch {
    /* noop */
  }
}

export function loadSettings(): Settings {
  const s = load<Partial<Settings>>(KEYS.settings, {});
  return {
    theme: s.theme === 'light' || s.theme === 'dark' ? s.theme : 'auto',
    persist: typeof s.persist === 'boolean' ? s.persist : DEFAULT_SETTINGS.persist,
  };
}

export const sanitizeSteps = (x: unknown): Step[] => (Array.isArray(x) ? x.map(sanitizeStep).filter((s): s is Step => !!s).slice(0, 30) : []);

export function loadRecipes(): Recipe[] {
  const r = load<unknown>(KEYS.recipes, []);
  if (!Array.isArray(r)) return [];
  return r
    .filter((x): x is { name: string; steps: unknown } => !!x && typeof x.name === 'string')
    .map((x) => ({ name: x.name.slice(0, 60), steps: sanitizeSteps(x.steps) }))
    .filter((x) => x.steps.length > 0)
    .slice(0, 50);
}

export function loadRuleSets(): RuleSet[] {
  const r = load<unknown>(KEYS.rulesets, []);
  if (!Array.isArray(r)) return [];
  return r
    .filter((x): x is { name: string; rules: unknown } => !!x && typeof x.name === 'string')
    .map((x) => ({ name: x.name.slice(0, 60), rules: (sanitizeStep({ op: 'replace', p: { rules: x.rules } })?.p.rules as Rule[]) ?? [] }))
    .filter((x) => x.rules.length > 0)
    .slice(0, 50);
}

// ---- レシピの共有（URL の # 以降。入力した文章は入れない） ----

const b64url = (s: string) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const unb64url = (s: string) => {
  const b = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4));
  return new TextDecoder().decode(Uint8Array.from(b, (c) => c.charCodeAt(0)));
};

export function encodeRecipe(steps: Step[]): string {
  return b64url(JSON.stringify(steps.map((s) => ({ op: s.op, p: s.p }))));
}

export function decodeRecipe(hash: string): Step[] | null {
  const m = hash.match(/recipe=([A-Za-z0-9_-]+)/);
  if (!m) return null;
  try {
    const steps = sanitizeSteps(JSON.parse(unb64url(m[1])));
    return steps.length ? steps : null;
  } catch {
    return null;
  }
}
