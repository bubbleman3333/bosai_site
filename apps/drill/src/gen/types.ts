/** 問題の表現。印刷・画面・採点で同じものを使う */

/** 式の部品: 数・演算子・分数・□（答えを書く場所）・文字 */
export type Tok =
  | { t: 'n'; v: string }
  | { t: 'op'; v: string }
  | { t: 'f'; n: number; d: number; w?: number }
  | { t: 'box'; field?: number }
  | { t: 'txt'; v: string };

/** 答えの欄（1 問に 1〜2 個。わり算のあまり・時計の時と分・分数 2 つなど） */
export type Field = {
  /** 欄の前に出す言葉（例「あまり」） */
  label?: string;
  /** 欄の後ろの単位（例「円」「cm」） */
  suffix?: string;
  /** 正しい答え（表示用の文字列） */
  answer: string;
  /** 採点のしかた: 数（既定）・分数（約分済みが正解）・記号（＞＜＝）・文字列 */
  kind?: 'num' | 'frac' | 'cmp' | 'text';
};

export type Hissan =
  | { op: '+' | '-' | '×'; a: string; b: string; result: string; partials?: string[] }
  | { op: '÷'; a: string; b: string; q: string; r: string };

export type Problem = {
  /** 表示のしかた */
  view: 'expr' | 'hissan' | 'clock' | 'money' | 'word';
  /** 式（expr・word の答えの行） */
  expr?: Tok[];
  /** 文章（文章題・指示） */
  text?: string;
  hissan?: Hissan;
  clock?: { h: number; m: number; /** 「○分後」を聞く */ after?: number };
  money?: number[];
  fields: Field[];
  /** 苦手の分析に使う分類（例「7のだん」「くり上がりあり」） */
  tag: string;
  /** 重複を避けるためのキー */
  key: string;
};

/** 答えのページ・採点結果の表示用 */
export function answerText(p: Problem): string {
  return p.fields.map((f) => `${f.label ?? ''}${f.answer}${f.suffix ?? ''}`).join('　');
}
