export type Cat = 'main' | 'side' | 'soup';
export type Genre = 'wa' | 'yo' | 'chu';
/** 主材料（主菜が続かないようにする単位） */
export type MainIng = 'chicken' | 'pork' | 'beef' | 'ground' | 'fish' | 'seafood' | 'egg' | 'tofu' | 'veg' | 'other';

export const CAT_JA: Record<Cat, string> = { main: '主菜', side: '副菜', soup: '汁物' };
export const GENRE_JA: Record<Genre, string> = { wa: '和', yo: '洋', chu: '中' };
export const MAIN_JA: Record<MainIng, string> = {
  chicken: '鶏肉',
  pork: '豚肉',
  beef: '牛肉',
  ground: 'ひき肉',
  fish: '魚',
  seafood: 'えび・いか・貝',
  egg: '卵',
  tofu: '豆腐・大豆',
  veg: '野菜',
  other: 'その他',
};

export type Recipe = {
  id: string;
  title: string;
  cat: Cat;
  genre: Genre;
  main: MainIng;
  /** 調理時間の目安（分） */
  time: number;
  tags: string[];
  /** 何人分の分量か */
  serves: number;
  /** [名前, 分量] */
  ings: [string, string][];
  steps: string[];
  /** 作り置きの冷蔵保存の目安（日）。一般的な目安 */
  keep?: number;
  /** 自分で作ったレシピ */
  user?: boolean;
  memo?: string;
};

export type DayMenu = { main: string; side: string; soup: string | null };

export type GenOpts = {
  days: number;
  /** 調理時間の上限（分、0 は上限なし） */
  maxTime: number;
  /** 和洋中のバランスをとる */
  balance: boolean;
  /** 副菜を作り置き（何日か続けて食べる） */
  tsukurioki: boolean;
  soup: boolean;
  /** 和洋中のしぼりこみ（空はすべて） */
  genres: Genre[];
  /** 使わない主材料 */
  avoid: MainIng[];
};

export type Week = {
  start: string;
  seed: number;
  opts: GenOpts;
  days: DayMenu[];
  /** 入れ替えた回数（日ごと。入れ替えの乱数に使う） */
  rolls: number[];
};

export type Stock = { id: string; name: string; qty: string; date: string; place: 'fridge' | 'freezer' | 'pantry' };
export type Extra = { id: string; name: string; amount: string };
export type Theme = 'auto' | 'light' | 'dark';

export type Store = {
  version: 1;
  week: Week | null;
  servings: number;
  myRecipes: Recipe[];
  /** 買い物リストのチェック（材料名） */
  checked: string[];
  /** 家にあるので買わない（材料名） */
  have: string[];
  /** 買い物リストに足した物 */
  extras: Extra[];
  stock: Stock[];
  favorites: string[];
  settings: { theme: Theme; hideSeasoning: boolean; useStock: boolean; foodId: string };
};
