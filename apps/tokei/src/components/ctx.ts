import type { AppState, Settings, View } from '../core/state.ts';

export type Big = { kind: 'timer'; id: string } | { kind: 'sw' } | { kind: 'iv' } | { kind: 'pres' } | { kind: 'clock' };

/** 各画面に渡すもの */
export type Ctx = {
  s: AppState;
  now: number;
  settings: Settings;
  /** 状態を変える（保存もされる）。ユーザー操作の中で呼ぶので音のロックも外す */
  update: (f: (s: AppState) => AppState) => void;
  setSettings: (p: Partial<Settings>) => void;
  setView: (v: View) => void;
  toast: (msg: string) => void;
  openBig: (b: Big) => void;
  /** 共有 URL をコピー（クエリは ? から） */
  share: (query: string, label: string) => void;
  /** 最初に目立たせるタイマー（ランディング・共有 URL） */
  focusId: string | null;
  /** 時計の画面で最初に見せる欄 */
  section: 'world' | 'jihou' | null;
};
