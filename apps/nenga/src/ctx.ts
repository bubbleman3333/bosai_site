import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { Draft, Fav, Settings } from './lib/storage.ts';

export type AppCtx = {
  favs: Fav[];
  toggleFav: (text: string, from: string) => void;
  drafts: Draft[];
  saveDraft: (d: Draft) => void;
  removeDraft: (id: string) => void;
  removeFav: (text: string) => void;
  notify: (msg: string) => void;
  settings: Settings;
  setPerLine: (n: number) => void;
  /** 「今日」（テストで固定できるように、描画時に 1 回だけ取る） */
  now: Date;
};

export const Ctx = createContext<AppCtx>(null as unknown as AppCtx);
export const useApp = () => useContext(Ctx);
