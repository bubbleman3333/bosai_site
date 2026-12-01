// 第 1 診断のタイプ。定義の実体は src/quizzes/oshikatsu/ja.ts
import { OSHIKATSU_JA } from '../quizzes/oshikatsu/ja.ts';
import type { TypeDef } from '../quizzes/types.ts';
import type { ElementKey } from './elements.ts';

export type TypeId = string;
export interface ShindanType extends TypeDef {
  main: ElementKey;
  sub: ElementKey;
}

/** best（最高の相棒）の共通理由文 */
export const BEST_REASON = OSHIKATSU_JA.bestReason;

export const TYPES: ShindanType[] = OSHIKATSU_JA.types as ShindanType[];

export const TYPE_MAP: Record<string, ShindanType> = Object.fromEntries(TYPES.map((t) => [t.id, t]));

export function getType(id: string): ShindanType | undefined {
  return Object.prototype.hasOwnProperty.call(TYPE_MAP, id) ? TYPE_MAP[id] : undefined;
}
