/**
 * 診断の定義データ。画面・採点・OGP・カード・シェアはすべてこの定義を引数に取る。
 * 新しい診断は docs/NEW_QUIZ.md の手順で定義ファイルを書き、src/quizzes/index.ts に登録する。
 */
import type { UiStrings } from './ui.ts';

export type Locale = 'ja' | 'en';

export interface ElementDef {
  key: string;
  /** 成分名 */
  name: string;
  /** 意味 */
  meaning: string;
  color: string;
}

export interface ChoiceDef {
  el: string;
  text: string;
}

export interface QuestionDef {
  no: number;
  text: string;
  /** 成分の並び順（表示時はシャッフル） */
  choices: ChoiceDef[];
}

export interface TypeDef {
  /** `${main}-${sub}` */
  id: string;
  main: string;
  sub: string;
  name: string;
  emoji: string;
  /** Twemoji のファイル名（コードポイント） */
  twemoji: string;
  catch: string;
  description: string;
  aruaru: [string, string, string];
  /** あるあるの追加 2 個（チェック用に計 5 個） */
  aruaruMore: [string, string];
  strength: string;
  caution: string;
  advice: string;
  best: string;
  spark: string;
  sparkReason: string;
  affiliate: [string, string, string];
}

export type PairRuleKey = 'twin' | 'best' | 'spark' | 'sameMain' | 'mentor' | 'sameSub' | 'opposite';

export interface PairRule {
  label: string;
  percent: number;
  text: string;
}

export interface QuizDefinition {
  /** URL に使う識別子。最初の診断（既定）は URL に出ない */
  slug: string;
  locale: Locale;
  title: string;
  tagline: string;
  /** # を付けないハッシュタグ */
  hashtag: string;
  /** 「12 問・約 1 分・全 12 タイプ」のような短い説明 */
  meta: string;
  /** 並び順が固定順のタイブレーク */
  elements: ElementDef[];
  questions: QuestionDef[];
  types: TypeDef[];
  /** best（最高の相棒）の共通理由文 */
  bestReason: string;
  pairRules: Record<PairRuleKey, PairRule>;
  /** 2 人のメイン成分の組（`a|b`、elements の並び順で小さい方が先）→ おすすめの推し活 */
  pairActivities: Record<string, string>;
  /** ダウンロード等のファイル名の頭 */
  filePrefix: string;
  ui: UiStrings;
}
