/** 保存データの型 */

/** 4 段階の自己評価: 1 もう一度・2 難しい・3 普通・4 簡単 */
export type Rating = 1 | 2 | 3 | 4;

export type Srs = {
  /** 次に復習する日（YYYY-MM-DD）。新しいカードは空 */
  due: string;
  /** 前回の間隔（日）。0 は「今日もう一度」 */
  interval: number;
  /** 易しさ係数（1.3〜3.0） */
  ease: number;
  /** 続けて覚えていた回数 */
  reps: number;
  /** 忘れた回数 */
  lapses: number;
  /** 最後に復習した日 */
  last: string;
};

export type Card = {
  id: string;
  deck: string;
  front: string;
  back: string;
  note: string;
  tags: string[];
  /** 端末内の画像（縮小した data URL）。表に出す */
  img?: string;
  created: number;
  srs: Srs;
  /** 学習した回数と、覚えていた回数（苦手ランキング用） */
  seen: number;
  ok: number;
};

export type Deck = { id: string; name: string; created: number; sample?: string };

/** 日ごとの学習の記録 */
export type DayLog = { n: number; ok: number; fresh: number };

export type Mode = 'flip' | 'type' | 'choice' | 'cloze';
export type Strictness = 'loose' | 'normal' | 'strict';

export type Settings = {
  theme: 'auto' | 'light' | 'dark';
  newPerDay: number;
  reviewPerDay: number;
  goal: number;
  autoSpeak: boolean;
  rate: number;
  strict: Strictness;
};

export type Data = {
  version: 1;
  decks: Deck[];
  cards: Card[];
  log: Record<string, DayLog>;
  settings: Settings;
  best: number;
};
