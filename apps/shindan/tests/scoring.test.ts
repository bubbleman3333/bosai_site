import { describe, expect, it } from 'vitest';
import { score } from '../src/lib/scoring';
import { shuffle } from '../src/lib/shuffle';
import { ELEMENT_KEYS, type ElementKey } from '../src/data/elements';
import { TYPES, TYPE_MAP } from '../src/data/types';

const rep = (el: ElementKey, n: number): ElementKey[] => Array(n).fill(el);

describe('score', () => {
  it('全問 go → go-say（サブは 0 点同士なので固定順）', () => {
    const r = score(rep('go', 12));
    expect(r.main).toBe('go');
    expect(r.sub).toBe('say');
    expect(r.typeId).toBe('go-say');
    expect(r.percents).toEqual({ go: 100, say: 0, dig: 0, buy: 0 });
    expect(r.counts).toEqual({ go: 12, say: 0, dig: 0, buy: 0 });
  });

  it('dig×5, say×4, go×2, buy×1 → dig-say', () => {
    const r = score([...rep('dig', 5), ...rep('say', 4), ...rep('go', 2), 'buy']);
    expect(r.typeId).toBe('dig-say');
  });

  it('メイン同点: 後ろで選んだ成分がメイン', () => {
    const r = score([...rep('go', 6), ...rep('buy', 6)]);
    expect(r.typeId).toBe('buy-go');
  });

  it('サブ同点: 後ろで選んだ成分がサブ', () => {
    const r = score([...rep('go', 3), ...rep('say', 6), ...rep('dig', 3)]);
    expect(r.typeId).toBe('say-dig');
  });

  it('4 成分すべて 3 点 → 最後に選ばれた順', () => {
    // Q1-3 go, Q4-6 say, Q7-9 dig, Q10-12 buy → Q12 は buy、次に最後が遅いのは dig(Q9)
    expect(score([...rep('go', 3), ...rep('say', 3), ...rep('dig', 3), ...rep('buy', 3)]).typeId).toBe('buy-dig');
    // go,say,dig,buy の繰り返し → Q12 は buy、Q11 は dig
    const cyc = [0, 1, 2].flatMap(() => [...ELEMENT_KEYS]);
    expect(score(cyc).typeId).toBe('buy-dig');
    // 逆順の繰り返し → Q12 は go、Q11 は say
    const rev = [0, 1, 2].flatMap(() => [...ELEMENT_KEYS].reverse());
    expect(score(rev).typeId).toBe('go-say');
    // 1 つのパターン: buy,dig,go,say ×3 → Q12 say がメイン、Q11 go がサブ
    expect(score([0, 1, 2].flatMap(() => ['buy', 'dig', 'go', 'say'] as ElementKey[])).typeId).toBe('say-go');
  });

  it('percents の合計は 99〜101', () => {
    const cases: ElementKey[][] = [
      [...rep('go', 5), ...rep('say', 5), ...rep('dig', 1), 'buy'],
      [...rep('go', 3), ...rep('say', 3), ...rep('dig', 3), ...rep('buy', 3)],
      [...rep('go', 7), ...rep('say', 4), 'dig'],
    ];
    for (const c of cases) {
      const r = score(c);
      const sum = ELEMENT_KEYS.reduce((a, k) => a + r.percents[k], 0);
      expect(sum).toBeGreaterThanOrEqual(99);
      expect(sum).toBeLessThanOrEqual(101);
    }
  });

  it('回答数が 12 でなければ例外', () => {
    expect(() => score(rep('go', 11))).toThrow();
    expect(() => score(rep('go', 13))).toThrow();
    expect(() => score([])).toThrow();
  });

  it('ランダム 1000 回でも必ず 12 タイプのどれか', () => {
    let seed = 42;
    const rand = () => ((seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648);
    for (let i = 0; i < 1000; i++) {
      const answers = Array.from({ length: 12 }, () => ELEMENT_KEYS[Math.floor(rand() * 4)]);
      const r = score(answers);
      expect(TYPE_MAP[r.typeId]).toBeDefined();
      expect(r.main).not.toBe(r.sub);
    }
  });

  it('12 タイプすべてに到達できる', () => {
    for (const t of TYPES) {
      expect(score([...rep(t.main, 7), ...rep(t.sub, 5)]).typeId).toBe(t.id);
    }
  });
});

describe('shuffle', () => {
  it('要素は変わらず、元配列は変更しない', () => {
    const src = [1, 2, 3, 4];
    const out = shuffle(src, () => 0);
    expect(src).toEqual([1, 2, 3, 4]);
    expect([...out].sort()).toEqual([1, 2, 3, 4]);
  });

  it('乱数を注入すると結果が決まる', () => {
    expect(shuffle([1, 2, 3, 4], () => 0)).toEqual([2, 3, 4, 1]);
    expect(shuffle([1, 2, 3, 4], () => 0.999)).toEqual([1, 2, 3, 4]);
  });
});
