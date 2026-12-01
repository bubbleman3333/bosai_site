import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { Data, Mode } from '../core/types.ts';

export type View = 'home' | 'study' | 'cards' | 'stats' | 'settings' | 'print';

export type Toast = { msg: string; action?: { label: string; run: () => void }; id: number };

/** 学習の始め方（ランディング・ホームのボタンから渡す） */
export type StudyStart = { deck: string; mode?: Mode; weak?: boolean; auto?: boolean };

export type Ctx = {
  data: Data;
  today: string;
  update: (fn: (d: Data) => Data) => void;
  toast: (msg: string, action?: Toast['action']) => void;
  go: (v: View, opt?: { section?: string; deck?: string; study?: StudyStart }) => void;
  /** 選んでいるデッキ（'' はすべて） */
  deck: string;
  setDeck: (id: string) => void;
  section: string;
  study: StudyStart | null;
};

export const AppCtx = createContext<Ctx | null>(null);
export const useApp = () => useContext(AppCtx)!;
