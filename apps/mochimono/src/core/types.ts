/**
 * Mochimono のデータ形式。テンプレートは「条件 → 項目と数量」を宣言的に書いたデータで、
 * 関数を持たない（テストしやすく、共有 URL にも条件だけを入れられるように）。
 */

export type Season = 'spring' | 'summer' | 'autumn' | 'winter';
export const SEASONS: { id: Season; label: string }[] = [
  { id: 'spring', label: '春' },
  { id: 'summer', label: '夏' },
  { id: 'autumn', label: '秋' },
  { id: 'winter', label: '冬' },
];

/** リストの種類。pack = 持ち物、todo = やること（日付つき） */
export type Kind = 'pack' | 'todo';

/** 条件（テンプレートごとに使う欄だけ画面に出す） */
export type Cond = {
  /** 泊数（旅行）または日数（備蓄）。テンプレートの dur で意味が決まる */
  n: number;
  adults: number;
  kids: number;
  season: Season;
  /** テンプレートごとのオプション（車で行く・赤ちゃん連れ など）の id */
  opts: string[];
  /** やることリストの基準日（引っ越し日・入学式など） YYYY-MM-DD */
  date?: string;
};

/**
 * 数量のきまり。
 * - by: one = 1 つ / days = 日数ぶん / nights = 泊数ぶん
 * - n: by の数にかける数（1 日 3 リットルなら 3）
 * - add: 足す数 / min・max: 1 人あたりの下限・上限（洗濯する前提で上限をつける など）
 * - who: all = 人数ぶん / adults = 大人の数ぶん / kids = 子どもの数ぶん / group = グループで 1 つの数
 */
export type QtyRule = {
  by: 'one' | 'days' | 'nights';
  n?: number;
  add?: number;
  min?: number;
  max?: number;
  who?: 'all' | 'adults' | 'kids' | 'group';
  unit: string;
};

/** 項目を入れる条件（すべて満たすときに入る） */
export type ItemIf = {
  season?: Season[];
  /** 子どもがいるとき true / いないとき false */
  kids?: boolean;
  /** このオプションが選ばれているとき（どれか 1 つ） */
  opt?: string[];
  /** このオプションが選ばれていないとき */
  notOpt?: string[];
  /** 泊数（日数）がこの数以上 */
  minN?: number;
};

export type TplItem = {
  /** テンプレートの中で一意。チェックの引き継ぎに使う */
  id: string;
  name: string;
  cat: string;
  qty?: QtyRule;
  if?: ItemIf;
  note?: string;
  /** やること: 基準日の何日前までに（マイナスは基準日のあと） */
  due?: number;
};

export type Cat = { id: string; name: string };
export type Source = { label: string; url: string };
/** needsKids: 選ぶと子どもを 1 人以上にする（赤ちゃん連れ など） */
export type OptDef = { id: string; label: string; on?: boolean; needsKids?: boolean };

export type Template = {
  id: string;
  name: string;
  /** 短い名前（ボタン用） */
  short: string;
  emoji: string;
  kind: Kind;
  desc: string;
  /** 泊数・日数の欄（無ければ出さない） */
  dur?: { label: string; unit: string; kind: 'nights' | 'days'; min: number; max: number };
  /** 人数の欄を出すか */
  people?: boolean;
  /** 季節の欄を出すか */
  season?: boolean;
  /** やることの基準日の名前（引っ越し日 など）。kind が todo のときに使う */
  dateLabel?: string;
  /** 基準日の既定（今日から n 日後・年末 12/30・次の 4/6） */
  dateOffset?: number | 'yearEnd' | 'april';
  options: OptDef[];
  defaults: Partial<Omit<Cond, 'opts'>>;
  cats: Cat[];
  items: TplItem[];
  /** 公的な情報の出典 */
  sources?: Source[];
  /** 画面と説明に出す注意書き */
  caution?: string;
};

/** チェックリストの 1 項目 */
export type Item = {
  id: string;
  name: string;
  cat: string;
  qty: number;
  unit: string;
  done: boolean;
  note?: string;
  due?: number;
  /** 毎回忘れる物の印 */
  star?: boolean;
};

export type List = {
  id: string;
  title: string;
  /** もとにしたテンプレート（自分のテンプレートは my:<id>、何もなしは custom） */
  tpl: string;
  kind: Kind;
  cond?: Cond;
  /** やることの基準日 */
  date?: string;
  cats: Cat[];
  items: Item[];
  created: number;
  updated: number;
};

export type MyTemplate = {
  id: string;
  name: string;
  kind: Kind;
  cats: Cat[];
  items: Omit<Item, 'done'>[];
  created: number;
};

export type SortMode = 'manual' | 'undone' | 'name' | 'due';
export type Theme = 'auto' | 'light' | 'dark';

export type Store = {
  version: 1;
  current: string | null;
  lists: List[];
  myTemplates: MyTemplate[];
  /** 毎回忘れる物（名前とテンプレート）。次に同じテンプレートで作るときに印をつけて入れる */
  forgot: { name: string; tpl: string; cat: string }[];
  settings: { theme: Theme; hideDone: boolean; sort: SortMode };
};
