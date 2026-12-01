import { createContext } from 'preact';
import { useContext } from 'preact/hooks';
import type { Recipe, Store } from '../core/types.ts';

export type Tab = 'convert' | 'menu' | 'shop' | 'recipes' | 'fridge' | 'more';

export type Ctx = {
  store: Store;
  set: (fn: (s: Store) => Store) => void;
  /** 最初からのレシピ＋自分のレシピ */
  recipes: Recipe[];
  byId: Map<string, Recipe>;
  notify: (text: string, undo?: () => void) => void;
  go: (t: Tab) => void;
  openRecipe: (id: string) => void;
  today: string;
  /** /bosai_site/ など。ほかのツールへのリンクに使う */
  appsRoot: string;
};

export const AppCtx = createContext<Ctx>(null as unknown as Ctx);
export const useApp = () => useContext(AppCtx);
