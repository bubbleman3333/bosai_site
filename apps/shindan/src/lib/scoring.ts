import { ELEMENT_KEYS, isElementKey, type ElementKey } from '../data/elements';
import type { TypeId } from '../data/types';

export const QUESTION_COUNT = 12;

export interface ScoreResult {
  counts: Record<ElementKey, number>;
  percents: Record<ElementKey, number>;
  main: ElementKey;
  sub: ElementKey;
  typeId: TypeId;
}

/**
 * 回答（質問順の成分 key 配列）から結果を出す。
 * 同点: 後ろの質問で選ばれた成分が勝つ → どちらも 0 点なら go > say > dig > buy。
 */
export function score(answers: readonly ElementKey[]): ScoreResult {
  if (answers.length !== QUESTION_COUNT) {
    throw new Error(`answers must have ${QUESTION_COUNT} items (got ${answers.length})`);
  }
  const counts = { go: 0, say: 0, dig: 0, buy: 0 } as Record<ElementKey, number>;
  const last = { go: -1, say: -1, dig: -1, buy: -1 } as Record<ElementKey, number>;
  answers.forEach((el, i) => {
    if (!isElementKey(el)) throw new Error(`invalid answer: ${String(el)}`);
    counts[el] += 1;
    last[el] = i;
  });

  const ranked = ELEMENT_KEYS.slice().sort((a, b) => {
    if (counts[b] !== counts[a]) return counts[b] - counts[a];
    if (last[b] !== last[a]) return last[b] - last[a];
    return ELEMENT_KEYS.indexOf(a) - ELEMENT_KEYS.indexOf(b);
  });
  const [main, sub] = ranked;

  const percents = { go: 0, say: 0, dig: 0, buy: 0 } as Record<ElementKey, number>;
  for (const k of ELEMENT_KEYS) percents[k] = Math.round((counts[k] / QUESTION_COUNT) * 100);

  return { counts, percents, main, sub, typeId: `${main}-${sub}` as TypeId };
}
