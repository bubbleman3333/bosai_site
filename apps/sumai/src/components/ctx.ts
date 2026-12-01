import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { Data } from '../core/store.ts';

export type TabId = 'meyasu' | 'shoki' | 'hikaku' | 'hikkoshi' | 'sumi';

export type Ctx = {
  data: Data;
  update: (f: (d: Data) => Data) => void;
  go: (t: TabId, focus?: string) => void;
  toast: (msg: string, undo?: () => void) => void;
  /** ランディングの指定（例: nenshu・two） */
  preset: string;
  appsRoot: string;
  base: string;
};
export const AppCtx = createContext<Ctx>(null as unknown as Ctx);
export const useApp = () => useContext(AppCtx);

/** 画面ごとの入力を保存する */
export function useForm<T extends Record<string, unknown>>(key: string, defaults: T, fix: (v: Record<string, unknown>, d: T) => T = (v, d) => ({ ...d, ...v }) as T): [T, (patch: Partial<T>) => void] {
  const { data, update } = useApp();
  const cur = fix(data.forms[key] ?? {}, defaults);
  const set = (patch: Partial<T>) => update((d) => ({ ...d, forms: { ...d.forms, [key]: { ...fix(d.forms[key] ?? {}, defaults), ...patch } } }));
  return [cur, set];
}

