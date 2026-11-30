import { ELEMENT_KEYS, type ElementKey } from '../data/elements.ts';
import type { TypeId } from '../data/types.ts';

export const QUESTION_COUNT = 12;

export interface ScoreResult {
  counts: Record<ElementKey, number>;
  percents: Record<ElementKey, number>;
  main: ElementKey;
  sub: ElementKey;
  typeId: TypeId;
}

export interface GenericScore {
  counts: Record<string, number>;
  percents: Record<string, number>;
  main: string;
  sub: string;
  typeId: string;
}

/**
 * 任意の成分 key 一覧で採点する（key の並びが固定順のタイブレーク）。
 * 同点: 後ろの質問で選ばれた成分が勝つ → どちらも 0 点なら key の並び順。
 */
export function scoreWith(keys: readonly string[], answers: readonly string[], questionCount: number): GenericScore {
  if (answers.length !== questionCount) {
    throw new Error(`answers must have ${questionCount} items (got ${answers.length})`);
  }
  const counts: Record<string, number> = {};
  const last: Record<string, number> = {};
  for (const k of keys) {
    counts[k] = 0;
    last[k] = -1;
  }
  answers.forEach((el, i) => {
    if (!keys.includes(el)) throw new Error(`invalid answer: ${String(el)}`);
    counts[el] += 1;
    last[el] = i;
  });

  const ranked = keys.slice().sort((a, b) => {
    if (counts[b] !== counts[a]) return counts[b] - counts[a];
    if (last[b] !== last[a]) return last[b] - last[a];
    return keys.indexOf(a) - keys.indexOf(b);
  });
  const [main, sub] = ranked;

  const percents: Record<string, number> = {};
  for (const k of keys) percents[k] = Math.round((counts[k] / questionCount) * 100);

  return { counts, percents, main, sub, typeId: `${main}-${sub}` };
}

/** 第 1 診断（4 成分・12 問）の採点 */
export function score(answers: readonly ElementKey[]): ScoreResult {
  return scoreWith(ELEMENT_KEYS, answers, QUESTION_COUNT) as ScoreResult;
}
