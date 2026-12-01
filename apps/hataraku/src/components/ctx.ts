import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { Data } from '../core/store.ts';

export type TabId = 'kinmu' | 'zangyou' | 'yuukyuu' | 'kansan' | 'meisai';

export type Ctx = {
  data: Data;
  update: (f: (d: Data) => Data) => void;
  go: (t: TabId, focus?: string) => void;
  toast: (msg: string, undo?: () => void) => void;
  /** ランディングの指定（例: yakin・night・part） */
  preset: string;
  appsRoot: string;
  base: string;
  today: string;
  /** 今の時刻（分）。打刻に使う */
  nowMin: () => number;
};
export const AppCtx = createContext<Ctx>(null as unknown as Ctx);
export const useApp = () => useContext(AppCtx);

/** 画面ごとの入力を保存する */
export function useForm<T extends Record<string, unknown>>(key: string, defaults: T): [T, (patch: Partial<T>) => void] {
  const { data, update } = useApp();
  const fix = (v: Record<string, unknown>): T => {
    const out = { ...defaults } as Record<string, unknown>;
    for (const k of Object.keys(defaults)) if (k in v && typeof v[k] === typeof defaults[k] && Array.isArray(v[k]) === Array.isArray(defaults[k])) out[k] = v[k];
    return out as T;
  };
  const cur = fix(data.forms[key] ?? {});
  const set = (patch: Partial<T>) => update((d) => ({ ...d, forms: { ...d.forms, [key]: { ...fix(d.forms[key] ?? {}), ...patch } } }));
  return [cur, set];
}
