import { createContext } from 'preact';
import type { Pet, Store } from '../core/types.ts';

export type View = 'home' | 'age' | 'food' | 'record' | 'care' | 'more';
export type Toast = { id: number; msg: string; action?: { label: string; run: () => void } };

export type Ctx = {
  store: Store;
  today: string;
  pet: Pet | null;
  update: (f: (s: Store) => Store) => void;
  updatePet: (id: string, f: (p: Pet) => Pet) => void;
  go: (v: View, section?: string) => void;
  toast: (msg: string, action?: Toast['action']) => void;
  openPetForm: (id?: string) => void;
  /** 最初に開いたときの指定（ランディングから: 犬か猫・大きさ・場所） */
  init: { sp: string; size: string; section: string };
};

export const AppCtx = createContext<Ctx>(null as unknown as Ctx);
