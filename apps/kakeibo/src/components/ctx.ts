import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { Book, Store } from '../core/types.ts';

export type View = 'home' | 'list' | 'graph' | 'budget' | 'settings';

export type Toast = { msg: string; action?: { label: string; run: () => void }; id: number };

export type Ctx = {
  store: Store;
  book: Book;
  today: string;
  update: (fn: (s: Store) => Store) => void;
  updateBook: (fn: (b: Book) => Book) => void;
  toast: (msg: string, action?: Toast['action']) => void;
  go: (v: View, section?: string) => void;
  /** 初めに開く場所（ランディングの指定） */
  section: string;
  /** 記帳したことを習慣の記録に残す */
  logToday: () => void;
};

export const AppCtx = createContext<Ctx | null>(null);
export const useApp = () => useContext(AppCtx)!;
