import { describe, expect, it } from 'vitest';
import { allPairs, canonicalPair, pairId, pairOf, parsePairId } from '../src/lib/pair';
import { TYPES } from '../src/data/types';
import { PAIR_ACTIVITIES_JA, PAIR_RULES_JA } from '../src/quizzes/oshikatsu/pair';

const LABELS = ['ふたごの 2 人', '最高の相棒', '刺激しあう 2 人', '同じ畑の仲間', '先生と生徒、ときどき逆', 'かくれ共通点の 2 人', '正反対だから、補いあう'];

describe('pairOf', () => {
  const pairs = allPairs();

  it('全 78 通り', () => {
    expect(pairs).toHaveLength(78);
    expect(new Set(pairs.map(([a, b]) => `${a}_${b}`)).size).toBe(78);
  });

  it('どの組み合わせもラベルが 7 種のどれか、逆順でも同じ', () => {
    for (const [a, b] of pairs) {
      const r = pairOf(a, b);
      expect(LABELS).toContain(r.label);
      expect(pairOf(b, a)).toEqual(r);
      expect(r.activity).toBeTruthy();
    }
  });

  it('鏡は 100、同じタイプは 88', () => {
    for (const t of TYPES) {
      expect(pairOf(t.id, t.best).percent).toBe(100);
      expect(pairOf(t.id, t.best).label).toBe('最高の相棒');
      expect(pairOf(t.id, t.id).percent).toBe(88);
      expect(pairOf(t.id, t.id).label).toBe('ふたごの 2 人');
    }
  });

  it('7 種のラベルすべてに到達し、具体例が表どおり', () => {
    const reached = new Set(pairs.map(([a, b]) => pairOf(a, b).label));
    expect([...reached].sort()).toEqual([...LABELS].sort());
    expect(pairOf('go-say', 'dig-say').key).toBe('spark'); // go-say の spark
    expect(pairOf('go-say', 'go-dig').key).toBe('sameMain');
    expect(pairOf('go-say', 'say-dig').key).toBe('mentor'); // go-say のサブ(say)が相手のメイン
    expect(pairOf('go-say', 'dig-say').key).toBe('spark');
    expect(pairOf('go-dig', 'say-dig').key).toBe('sameSub');
    const opp = pairOf('go-say', 'buy-dig');
    expect(opp.label).toBe('正反対だから、補いあう');
    expect(opp.percent).toBe(72);
    expect(opp.activity).toBe('物販も現場も、役割分担で全部まわる 1 日を。');
  });

  it('正規形 ID の往復', () => {
    expect(canonicalPair('buy-dig', 'go-say')).toEqual(['go-say', 'buy-dig']);
    expect(pairId('buy-dig', 'go-say')).toBe('go-say_buy-dig');
    expect(parsePairId('go-say_buy-dig')).toEqual(['go-say', 'buy-dig']);
    expect(parsePairId('go-say')).toBeNull();
    for (const [a, b] of allPairs()) expect(pairId(...(parsePairId(pairId(b, a))!))).toBe(`${a}_${b}`);
  });

  it('文言が PLAN-phase2.md の表と一字一句同じ', () => {
    expect(Object.values(PAIR_RULES_JA).map((r) => [r.label, r.percent])).toEqual([
      ['ふたごの 2 人', 88], ['最高の相棒', 100], ['刺激しあう 2 人', 95], ['同じ畑の仲間', 85],
      ['先生と生徒、ときどき逆', 82], ['かくれ共通点の 2 人', 78], ['正反対だから、補いあう', 72],
    ]);
    expect(Object.keys(PAIR_ACTIVITIES_JA)).toHaveLength(10);
  });
});
