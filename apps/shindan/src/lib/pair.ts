import { OSHIKATSU_JA } from '../quizzes/oshikatsu/ja.ts';
import type { PairRuleKey, QuizDefinition } from '../quizzes/types.ts';

export interface PairResult {
  key: PairRuleKey;
  label: string;
  percent: number;
  text: string;
  /** 2 人におすすめの推し活 */
  activity: string;
}

/** 正規形: タイプの並び順で小さい方を先に */
export function canonicalPair(a: string, b: string, def: QuizDefinition = OSHIKATSU_JA): [string, string] {
  const ids = def.types.map((t) => t.id);
  return ids.indexOf(a) <= ids.indexOf(b) ? [a, b] : [b, a];
}

export function pairId(a: string, b: string, def: QuizDefinition = OSHIKATSU_JA): string {
  return canonicalPair(a, b, def).join('_');
}

export function parsePairId(id: string): [string, string] | null {
  const m = /^([a-z0-9]+-[a-z0-9]+)_([a-z0-9]+-[a-z0-9]+)$/.exec(id);
  return m ? [m[1], m[2]] : null;
}

/** 全組み合わせ（同じタイプ同士をふくむ）。12 タイプなら 78 通り */
export function allPairs(def: QuizDefinition = OSHIKATSU_JA): [string, string][] {
  const ids = def.types.map((t) => t.id);
  const out: [string, string][] = [];
  for (let i = 0; i < ids.length; i++) for (let j = i; j < ids.length; j++) out.push([ids[i], ids[j]]);
  return out;
}

/** メイン成分の組のキー（elements の並び順で小さい方が先） */
export function activityKey(mainA: string, mainB: string, def: QuizDefinition = OSHIKATSU_JA): string {
  const keys = def.elements.map((e) => e.key);
  const [x, y] = keys.indexOf(mainA) <= keys.indexOf(mainB) ? [mainA, mainB] : [mainB, mainA];
  return `${x}|${y}`;
}

/** 相性を決める（上から順に、最初に当てはまったもの） */
export function pairOf(a: string, b: string, def: QuizDefinition = OSHIKATSU_JA): PairResult {
  const ta = def.types.find((t) => t.id === a);
  const tb = def.types.find((t) => t.id === b);
  if (!ta || !tb) throw new Error(`unknown type: ${!ta ? a : b}`);
  let key: PairRuleKey;
  if (ta.id === tb.id) key = 'twin';
  else if (ta.best === tb.id) key = 'best';
  else if (ta.spark === tb.id || tb.spark === ta.id) key = 'spark';
  else if (ta.main === tb.main) key = 'sameMain';
  else if (ta.main === tb.sub || tb.main === ta.sub) key = 'mentor';
  else if (ta.sub === tb.sub) key = 'sameSub';
  else key = 'opposite';
  const rule = def.pairRules[key];
  return { key, ...rule, activity: def.pairActivities[activityKey(ta.main, tb.main, def)] };
}
