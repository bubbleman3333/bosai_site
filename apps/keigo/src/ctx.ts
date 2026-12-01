import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { Draft, Fav } from './lib/storage.ts';

export type AppCtx = {
  favs: Fav[];
  isFav: (text: string) => boolean;
  toggleFav: (text: string, from: string) => void;
  removeFav: (text: string) => void;
  drafts: Draft[];
  saveDraft: (d: Draft) => void;
  removeDraft: (id: string) => void;
  notify: (msg: string) => void;
  /** 文章チェックのタブで開く */
  openInCheck: (text: string) => void;
  /** 文章チェックに渡す文を受け取る（一度読んだら消す） */
  takePendingCheck: () => string | null;
};

export const Ctx = createContext<AppCtx>(null as unknown as AppCtx);
export const useApp = () => useContext(Ctx);
