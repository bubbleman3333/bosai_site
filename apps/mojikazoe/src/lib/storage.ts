/**
 * 下書きと設定の保存（ブラウザの localStorage だけ。外部には送らない）。
 */

import type { CountBasis } from './count.ts';
import type { RuleId } from './check.ts';
import type { Target } from './target.ts';

export type Draft = { id: string; title: string; text: string; updatedAt: number };

export type Theme = 'system' | 'light' | 'dark';
export type FontSize = 's' | 'm' | 'l' | 'xl';
export type TabId = 'count' | 'target' | 'check' | 'format' | 'analyze' | 'genkou';

export type Settings = {
  theme: Theme;
  fontSize: FontSize;
  tab: TabId;
  basis: CountBasis;
  target: Target | null;
  preset: string;
  maxSentence: number;
  rules: Partial<Record<RuleId, boolean>>;
  highlight: boolean;
  genkouIndent: boolean;
  genkouHalfPair: boolean;
};

export const DEFAULT_SETTINGS: Settings = {
  theme: 'system',
  fontSize: 'm',
  tab: 'count',
  basis: 'noSpace',
  target: null,
  preset: 'x',
  maxSentence: 80,
  rules: {},
  highlight: true,
  genkouIndent: false,
  genkouHalfPair: true,
};

export const KEY_DRAFTS = 'mojikazoe:v1:drafts';
export const KEY_SETTINGS = 'mojikazoe:v1:settings';
export const KEY_PRO = 'mojikazoe:pro';

/** 無料版で保存できる下書きの数 */
export const FREE_DRAFT_LIMIT = 5;
/** 1 つの下書きの上限（localStorage の容量を守るため） */
export const MAX_DRAFT_CHARS = 200_000;

type Store = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>;

function safeStore(): Store | null {
  try {
    return typeof localStorage === 'undefined' ? null : localStorage;
  } catch {
    return null;
  }
}

export function newId(): string {
  return Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
}

/** 本文の 1 行目からタイトルを作る */
export function titleFrom(text: string): string {
  const line = text.split(/\r?\n/).find((l) => l.trim() !== '')?.trim() ?? '';
  return line ? Array.from(line).slice(0, 24).join('') : '無題の下書き';
}

export function emptyDraft(): Draft {
  return { id: newId(), title: '', text: '', updatedAt: Date.now() };
}

export type DraftState = { drafts: Draft[]; currentId: string };

function isDraft(x: unknown): x is Draft {
  const d = x as Draft;
  return !!d && typeof d.id === 'string' && typeof d.text === 'string' && typeof d.title === 'string' && typeof d.updatedAt === 'number';
}

export function loadDrafts(store: Store | null = safeStore()): DraftState {
  try {
    const raw = store?.getItem(KEY_DRAFTS);
    if (raw) {
      const v = JSON.parse(raw) as DraftState;
      const drafts = Array.isArray(v.drafts) ? v.drafts.filter(isDraft) : [];
      if (drafts.length) return { drafts, currentId: drafts.some((d) => d.id === v.currentId) ? v.currentId : drafts[0].id };
    }
  } catch {
    /* 壊れていたら新しく始める */
  }
  const d = emptyDraft();
  return { drafts: [d], currentId: d.id };
}

/** 保存。容量オーバーなどで失敗したら false */
export function saveDrafts(state: DraftState, store: Store | null = safeStore()): boolean {
  try {
    store?.setItem(KEY_DRAFTS, JSON.stringify(state));
    return true;
  } catch {
    return false;
  }
}

export function loadSettings(store: Store | null = safeStore()): Settings {
  try {
    const raw = store?.getItem(KEY_SETTINGS);
    if (raw) {
      const v = JSON.parse(raw) as Partial<Settings>;
      return { ...DEFAULT_SETTINGS, ...v, rules: { ...(v.rules ?? {}) } };
    }
  } catch {
    /* 既定値で */
  }
  return { ...DEFAULT_SETTINGS };
}

export function saveSettings(s: Settings, store: Store | null = safeStore()): void {
  try {
    store?.setItem(KEY_SETTINGS, JSON.stringify(s));
  } catch {
    /* 保存できなくても動かす */
  }
}

export function isPro(store: Store | null = safeStore()): boolean {
  try {
    return store?.getItem(KEY_PRO) === '1';
  } catch {
    return false;
  }
}

export function draftLimit(pro: boolean): number {
  return pro ? Infinity : FREE_DRAFT_LIMIT;
}

/** 更新が新しい順 */
export function sortedDrafts(drafts: Draft[]): Draft[] {
  return [...drafts].sort((a, b) => b.updatedAt - a.updatedAt);
}

export function displayTitle(d: Draft): string {
  return d.title.trim() || titleFrom(d.text);
}
