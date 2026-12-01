/** 4 択の選択肢（同じデッキのほかのカードの答えから、重複なしで選ぶ） */
import { normalize } from './answer.ts';
import { plain } from './markup.ts';
import { shuffled } from './queue.ts';

export type Choice = { text: string; correct: boolean };

/**
 * answer: 正解の文字（記法つき）。pool: 選択肢の候補（同じデッキのほかのカードの答え）。
 * 正解と同じ（ゆれをそろえて同じ）ものと、候補どうしの重複を除いて n−1 個を選び、混ぜる。
 */
export function makeChoices(answer: string, pool: string[], n = 4, rng: () => number = Math.random): Choice[] {
  const key = (s: string) => normalize(plain(s));
  const seen = new Set([key(answer)]);
  const wrong: string[] = [];
  for (const p of shuffled(pool, rng)) {
    const k = key(p);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    wrong.push(p);
    if (wrong.length >= n - 1) break;
  }
  return shuffled([{ text: answer, correct: true }, ...wrong.map((text) => ({ text, correct: false }))], rng);
}
