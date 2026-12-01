// 第 1 診断（推し活いきもの診断）の成分。定義の実体は src/quizzes/oshikatsu/ja.ts
import { OSHIKATSU_JA } from '../quizzes/oshikatsu/ja.ts';
import type { ElementDef } from '../quizzes/types.ts';

export type ElementKey = 'go' | 'say' | 'dig' | 'buy';

export interface Element extends ElementDef {
  key: ElementKey;
}

/** 固定順（同点・0 点同士のときの優先順）: go > say > dig > buy */
export const ELEMENT_KEYS: readonly ElementKey[] = OSHIKATSU_JA.elements.map((e) => e.key as ElementKey);

export const ELEMENTS = Object.fromEntries(OSHIKATSU_JA.elements.map((e) => [e.key, e])) as Record<ElementKey, Element>;

export function isElementKey(v: unknown): v is ElementKey {
  return typeof v === 'string' && (ELEMENT_KEYS as readonly string[]).includes(v);
}
