/**
 * シフト表のデータ型。画面・自動作成・集計・出力で共通に使う。DOM に触れない。
 */

/** 勤務パターンの種類: 日勤系・夜勤・夜勤明け・休み */
export type PatternKind = 'work' | 'night' | 'ake' | 'off';

export type Pattern = {
  id: string;
  /** 表示名（例: 早番） */
  name: string;
  /** 表に出す 1〜2 文字（例: 早） */
  short: string;
  /** 背景色（#rrggbb） */
  color: string;
  /** 開始・終了（HH:MM）。終了が開始以前なら翌日にまたぐ */
  start: string;
  end: string;
  /** 休憩（分） */
  breakMin: number;
  kind: PatternKind;
};

export type Member = {
  id: string;
  name: string;
  /** 時給（円）。0 なら人件費に入れない */
  wage: number;
  /** 月の勤務日数の下限・上限（0 は指定なし） */
  minDays: number;
  maxDays: number;
  /** 月の勤務時間の下限・上限（0 は指定なし） */
  minHours: number;
  maxHours: number;
  /** 入れる勤務パターン（空なら全部） */
  allowed: string[];
  /** メモ（雇用形態など） */
  note: string;
};

/** 必要人数: パターン id → 曜日（0=日 … 6=土）と 7=祝日 の 8 要素 */
export type Requirements = Record<string, number[]>;

export type Rules = {
  /** 連続勤務の上限（日）。0 は指定なし */
  maxConsecutive: number;
  /** 夜勤の翌日は「明け」か休みにする */
  nightRest: boolean;
  /** 夜勤明けの翌日も休みにする */
  restAfterAke: boolean;
  /** 同じ日に入れない組み合わせ（メンバー id の組） */
  ngPairs: [string, string][];
  /** 自動作成のシード（同じ条件とシードなら同じ結果） */
  seed: number;
  /** 祝日の必要人数を「祝日」列で決める（オフなら曜日どおり） */
  useHolidayColumn: boolean;
};

/** 1 日ごとの必要人数の上書き（日 → パターン id → 人数） */
export type DayOverrides = Record<number, Record<string, number>>;

export type Sheet = {
  id: string;
  title: string;
  year: number;
  /** 1〜12 */
  month: number;
  members: Member[];
  patterns: Pattern[];
  /** メンバー id → 日ごとのパターン id（'' は未入力）。長さはその月の日数 */
  cells: Record<string, string[]>;
  /** メンバー id → 日ごとの固定（自動作成で変えない） */
  locks: Record<string, boolean[]>;
  /** メンバー id → 日ごとの希望（'' なし、'off' 休み希望、パターン id はその勤務の希望） */
  wishes: Record<string, string[]>;
  requirements: Requirements;
  overrides: DayOverrides;
  rules: Rules;
  /** 表の下に出すメモ（印刷にも出る） */
  note: string;
  updatedAt: number;
};

export const WEEK_JA = ['日', '月', '火', '水', '木', '金', '土'] as const;
