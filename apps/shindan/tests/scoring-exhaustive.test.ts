import { describe, expect, it } from 'vitest';
import { score } from '../src/lib/scoring';
import { ELEMENT_KEYS, type ElementKey } from '../src/data/elements';
import { TYPES } from '../src/data/types';

/** 12 点を 4 成分に分ける全通り（455 通り） */
function compositions(total: number, parts: number): number[][] {
  if (parts === 1) return [[total]];
  const out: number[][] = [];
  for (let i = 0; i <= total; i++) for (const rest of compositions(total - i, parts - 1)) out.push([i, ...rest]);
  return out;
}

function permutations<T>(xs: T[]): T[][] {
  if (xs.length <= 1) return [xs.slice()];
  return xs.flatMap((x, i) => permutations([...xs.slice(0, i), ...xs.slice(i + 1)]).map((p) => [x, ...p]));
}

/**
 * 参照実装（score とは別の書き方）: 「最後に選ばれた順」の並びが分かっている前提で、
 * 点数 → 後で選ばれた方 → 固定順 の 3 段の並べ替えで決める。
 */
function reference(counts: number[], lastOrder: ElementKey[]): string {
  const rank = (k: ElementKey) => {
    const i = ELEMENT_KEYS.indexOf(k);
    const lastPos = lastOrder.indexOf(k); // -1 = 未選択
    return [counts[i], lastPos, -i];
  };
  const sorted = [...ELEMENT_KEYS].sort((a, b) => {
    const ra = rank(a);
    const rb = rank(b);
    for (let j = 0; j < 3; j++) if (ra[j] !== rb[j]) return rb[j] - ra[j];
    return 0;
  });
  return `${sorted[0]}-${sorted[1]}`;
}

/** 点数と「最後に選ばれた順」から回答列を作る（各成分の最後の 1 回を末尾に lastOrder の順で置く） */
function build(counts: number[], lastOrder: ElementKey[], prefixReversed: boolean): ElementKey[] {
  const prefix: ElementKey[] = [];
  ELEMENT_KEYS.forEach((k, i) => {
    for (let n = 0; n < counts[i] - 1; n++) prefix.push(k);
  });
  if (prefixReversed) prefix.reverse();
  return [...prefix, ...lastOrder];
}

describe('採点の網羅テスト', () => {
  const comps = compositions(12, 4);

  it('分け方は 455 通り', () => {
    expect(comps).toHaveLength(455);
  });

  it('455 通り × 最後に選ばれた順の全並びで、参照実装と一致し main !== sub。12 タイプすべてに到達', () => {
    const reached = new Set<string>();
    let cases = 0;
    for (const counts of comps) {
      const chosen = ELEMENT_KEYS.filter((_, i) => counts[i] > 0);
      for (const order of permutations(chosen)) {
        for (const rev of [false, true]) {
          const answers = build(counts, order, rev);
          expect(answers).toHaveLength(12);
          const r = score(answers);
          expect(r.typeId, `${counts.join(',')} / ${order.join('>')}`).toBe(reference(counts, order));
          expect(r.main).not.toBe(r.sub);
          expect(ELEMENT_KEYS.map((k) => r.counts[k])).toEqual(counts);
          reached.add(r.typeId);
          cases++;
        }
      }
    }
    expect(cases).toBeGreaterThan(455 * 2);
    expect([...reached].sort()).toEqual(TYPES.map((t) => t.id).sort());
  });
});
