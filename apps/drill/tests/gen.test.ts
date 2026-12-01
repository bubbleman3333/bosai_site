import { describe, expect, it } from 'vitest';
import { genAdd, genBox, genDiv, genKuku, genMul, genSub, genSubTeens } from '../src/gen/arith.ts';
import { fmtDec, genDec, parseDec } from '../src/gen/decimal.ts';
import { genFrac } from '../src/gen/fraction.ts';
import { generate } from '../src/gen/index.ts';
import { genClock, genCompare, genMoney, genUnit, genWord, toKanjiNum } from '../src/gen/misc.ts';
import { ALL_LEVELS, TOPICS } from '../src/gen/topics.ts';
import type { Problem } from '../src/gen/types.ts';
import { digitCount, hasBorrow, hasCarry } from '../src/lib/carry.ts';
import { gcd, isReduced, parseFrac } from '../src/lib/frac.ts';
import { checkProblem } from '../src/lib/grade.ts';
import { createRng } from '../src/lib/rng.ts';
import { defaultSettings } from '../src/lib/settings.ts';

const SEEDS = Array.from({ length: 300 }, (_, i) => `seed-${i}`);
/** シードごとに 20 問ずつ作って fn で確かめる（300 シード × 20 問 = 6000 問） */
function each(make: (rng: ReturnType<typeof createRng>, i: number) => Problem, fn: (p: Problem) => void, n = 20) {
  for (const s of SEEDS) {
    const rng = createRng(s);
    for (let i = 0; i < n; i++) fn(make(rng, i));
  }
}
const nums = (p: Problem) => (p.expr ?? []).filter((t) => t.t === 'n').map((t) => Number((t as { v: string }).v.replace(/,/g, '')));
/** 自分の答えで採点すると正解になる（答えと採点のくい違いがない） */
const selfCheck = (p: Problem) => expect(checkProblem(p, p.fields.map((f) => f.answer)).every(Boolean)).toBe(true);

describe('たし算', () => {
  for (const [da, db] of [[1, 1], [2, 1], [2, 2], [3, 3], [4, 4], [3, 2]]) {
    it(`${da}けた＋${db}けた: くり上がりなしは一度も繰り上がらず、ありは必ず繰り上がる。けた数どおり`, () => {
      each((r) => genAdd(r, { da, db, carry: 'none' }, 'expr'), (p) => {
        const [a, b] = nums(p);
        expect(hasCarry(a, b)).toBe(false);
        expect([digitCount(a), digitCount(b)].sort()).toEqual([da, db].sort());
        expect(Number(p.fields[0].answer)).toBe(a + b);
        selfCheck(p);
      });
      each((r) => genAdd(r, { da, db, carry: 'must' }, 'hissan'), (p) => {
        const [a, b] = nums(p);
        expect(hasCarry(a, b)).toBe(true);
        expect([digitCount(a), digitCount(b)].sort()).toEqual([da, db].sort());
        expect(p.hissan && 'result' in p.hissan && p.hissan.result).toBe(String(a + b));
      });
    });
  }
  it('1けた＋1けたのくり上がりなしは答えが 9 以下', () => {
    each((r) => genAdd(r, { da: 1, db: 1, carry: 'none' }, 'expr'), (p) => expect(Number(p.fields[0].answer)).toBeLessThanOrEqual(9));
  });
});

describe('ひき算', () => {
  for (const [da, db] of [[2, 1], [2, 2], [3, 3], [4, 4], [3, 2], [1, 1]]) {
    it(`${da}けた − ${db}けた: 答えは 0 以上。くり下がりなし／ありの指定を守る`, () => {
      each((r) => genSub(r, { da, db, borrow: 'none' }, 'expr'), (p) => {
        const [a, b] = nums(p);
        expect(a - b).toBeGreaterThanOrEqual(0);
        expect(hasBorrow(a, b)).toBe(false);
        expect(digitCount(a)).toBe(da);
        expect(digitCount(b)).toBe(db);
        selfCheck(p);
      });
      if (da > 1)
        each((r) => genSub(r, { da, db, borrow: 'must' }, 'expr'), (p) => {
          const [a, b] = nums(p);
          expect(a - b).toBeGreaterThanOrEqual(0);
          expect(hasBorrow(a, b)).toBe(true);
          expect(digitCount(a)).toBe(da);
        });
    });
  }
  it('十いくつ − 1けた（くり下がりあり）は 11〜18 − 2〜9 で、一の位どうしは引けない', () => {
    each((r) => genSubTeens(r, { borrow: 'must' }), (p) => {
      const [a, b] = nums(p);
      expect(a).toBeGreaterThanOrEqual(11);
      expect(a).toBeLessThanOrEqual(18);
      expect(a % 10).toBeLessThan(b);
      expect(a - b).toBeGreaterThan(0);
    });
  });
});

describe('九九・かけ算', () => {
  it('選んだ段だけが出る。じゅんばんは ×1 から ×9 の順', () => {
    each((r, i) => genKuku(r, { dans: [3, 7], order: 'random' }, i), (p) => {
      const [a, b] = nums(p);
      expect([3, 7]).toContain(a);
      expect(b).toBeGreaterThanOrEqual(1);
      expect(b).toBeLessThanOrEqual(9);
      expect(Number(p.fields[0].answer)).toBe(a * b);
    });
    const r = createRng('x');
    const seq = Array.from({ length: 18 }, (_, i) => nums(genKuku(r, { dans: [7, 2], order: 'up' }, i)));
    expect(seq.slice(0, 9).map(([a, b]) => `${a}x${b}`)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9].map((b) => `2x${b}`));
    expect(seq[9]).toEqual([7, 1]);
    const down = nums(genKuku(r, { dans: [5], order: 'down' }, 0));
    expect(down).toEqual([5, 9]);
  });
  it('2けた以上のかけ算はけた数どおりで、部分積が正しい', () => {
    each((r) => genMul(r, { da: 3, db: 2 }, 'hissan'), (p) => {
      const [a, b] = nums(p);
      expect(digitCount(a)).toBe(3);
      expect(digitCount(b)).toBe(2);
      const h = p.hissan as { partials: string[]; result: string };
      expect(h.partials.map(Number)).toEqual([a * (b % 10), a * Math.floor(b / 10)]);
      expect(Number(h.result)).toBe(a * b);
    });
  });
});

describe('わり算', () => {
  it('「わり切れる」は必ずわり切れる（九九の範囲・けた指定とも）', () => {
    for (const o of [{ range: 'kuku' as const, da: 2, db: 1 }, { range: 'custom' as const, da: 2, db: 1 }, { range: 'custom' as const, da: 3, db: 1 }, { range: 'custom' as const, da: 3, db: 2 }, { range: 'custom' as const, da: 2, db: 2 }]) {
      each((r) => genDiv(r, { ...o, rem: 'none' }, 'expr'), (p) => {
        const [a, b] = nums(p);
        expect(a % b).toBe(0);
        expect(Number(p.fields[0].answer)).toBe(a / b);
        expect(p.fields).toHaveLength(1);
        if (o.range === 'custom') {
          expect(digitCount(a)).toBe(o.da);
          expect(digitCount(b)).toBe(o.db);
        } else {
          expect(b).toBeLessThanOrEqual(9);
          expect(a / b).toBeLessThanOrEqual(9);
        }
        selfCheck(p);
      });
    }
  });
  it('「あまりあり」は必ずあまりが出て、あまりはわる数より小さい', () => {
    for (const o of [{ range: 'kuku' as const, da: 2, db: 1 }, { range: 'custom' as const, da: 3, db: 1 }, { range: 'custom' as const, da: 3, db: 2 }]) {
      each((r) => genDiv(r, { ...o, rem: 'some' }, 'hissan'), (p) => {
        const [a, b] = nums(p);
        const q = Number(p.fields[0].answer), rem = Number(p.fields[1].answer);
        expect(rem).toBeGreaterThan(0);
        expect(rem).toBeLessThan(b);
        expect(q * b + rem).toBe(a);
        selfCheck(p);
      });
    }
  });
});

describe('小数', () => {
  it('答えは整数で計算した正確な値（誤差なし）', () => {
    for (const kind of ['add', 'sub', 'mulInt', 'divInt', 'mulDec', 'divDec'] as const) {
      each((r) => genDec(r, { kind, places: 2, intDigits: 2 }, 'hissan'), (p) => {
        const [a, b] = (p.expr ?? []).filter((t) => t.t === 'n').map((t) => parseDec((t as { v: string }).v, 4)!);
        const ans = parseDec(p.fields[0].answer, 4)!;
        const S = 10000;
        if (kind === 'add') expect(ans).toBe(a + b);
        if (kind === 'sub') expect(ans).toBe(a - b);
        if (kind === 'mulInt' || kind === 'mulDec') expect(ans * S).toBe(a * b);
        if (kind === 'divInt' || kind === 'divDec') expect(ans * b).toBe(a * S);
        expect(ans).toBeGreaterThan(0);
        selfCheck(p);
      }, 5);
    }
    expect(fmtDec(350, 2)).toBe('3.5');
    expect(fmtDec(5, 2)).toBe('0.05');
    expect(fmtDec(1200, 2)).toBe('12');
  });
});

describe('分数', () => {
  it('答えはいつも約分済み。通分は最小公倍数の分母', () => {
    for (const kind of ['reduce', 'addSame', 'subSame', 'addDiff', 'subDiff', 'mul', 'div'] as const) {
      for (const improper of [false, true]) {
        each((r) => genFrac(r, { kind, improper, mixed: improper }), (p) => {
          const v = parseFrac(p.fields[0].answer)!;
          expect(v).not.toBeNull();
          expect(isReduced(v)).toBe(true);
          expect(v.n).toBeGreaterThan(0);
          selfCheck(p);
          // 問題の分数に「4/4」のような整数と同じものは出さない
          for (const t of p.expr ?? []) if (t.t === 'f') expect(t.n % t.d === 0).toBe(false);
        }, 5);
      }
    }
    each((r) => genFrac(r, { kind: 'common', improper: false, mixed: false }), (p) => {
      const [x, y] = p.fields.map((f) => parseFrac(f.answer)!);
      const [fa, fb] = (p.expr ?? []).filter((t) => t.t === 'f') as { n: number; d: number }[];
      const l = (fa.d * fb.d) / gcd(fa.d, fb.d);
      expect(x.d).toBe(l);
      expect(y.d).toBe(l);
      expect(x.n * fa.d).toBe(fa.n * l);
      selfCheck(p);
    }, 5);
  });
  it('3年生（約分を習う前）の同じ分母の計算は、答えを約分しなくてよい問題だけ', () => {
    each((r) => genFrac(r, { kind: 'addSame', improper: false, mixed: false }), (p) => {
      const [x, y] = (p.expr ?? []).filter((t) => t.t === 'f') as { n: number; d: number }[];
      const sum = x.n + y.n;
      expect(sum).toBeLessThanOrEqual(x.d);
      expect(sum === x.d || gcd(sum, x.d) === 1).toBe(true);
    });
  });
});

describe('時計・お金・大小・単位・□・文章題', () => {
  it('時計: レベルどおりの分。○分後の答えが正しい', () => {
    each((r) => genClock(r, { level: 'five', mode: 'read' }), (p) => {
      expect(p.clock!.m % 5).toBe(0);
      expect(Number(p.fields[0].answer)).toBe(p.clock!.h);
      expect(Number(p.fields[1].answer)).toBe(p.clock!.m);
    });
    each((r) => genClock(r, { level: 'half', mode: 'read' }), (p) => expect([0, 30]).toContain(p.clock!.m));
    each((r) => genClock(r, { level: 'hour', mode: 'read' }), (p) => {
      expect(p.clock!.m).toBe(0);
      expect(p.fields).toHaveLength(1);
    });
    each((r) => genClock(r, { level: 'minute', mode: 'after' }), (p) => {
      const { h, m, after } = p.clock!;
      const t = ((h % 12) * 60 + m + after!) % 720;
      expect(Number(p.fields[0].answer) % 12).toBe(Math.floor(t / 60));
      expect(Number(p.fields[1].answer)).toBe(t % 60);
    });
  });
  it('お金: 合計とおつり', () => {
    each((r) => genMoney(r, { level: 'bills', mode: 'count' }), (p) => expect(Number(p.fields[0].answer)).toBe(p.money!.reduce((s, x) => s + x, 0)));
    each((r) => genMoney(r, { level: 'small', mode: 'count' }), (p) => p.money!.forEach((v) => expect([1, 5, 10, 50]).toContain(v)));
    each((r) => genMoney(r, { level: 'coins', mode: 'change' }), (p) => {
      const price = Number(p.text!.match(/^(\d+)円/)![1]);
      expect(Number(p.fields[0].answer)).toBe(p.money![0] - price);
      expect(Number(p.fields[0].answer)).toBeGreaterThan(0);
    });
  });
  it('大小: ＞＜＝ が数の大小と合う', () => {
    for (const range of ['10', '100', '1000', '10000'] as const) {
      each((r) => genCompare(r, { range }), (p) => {
        const [a, b] = nums(p);
        expect(p.fields[0].answer).toBe(a > b ? '>' : a < b ? '<' : '=');
        expect(Math.max(a, b)).toBeLessThanOrEqual(Number(range));
      });
    }
    each((r) => genCompare(r, { range: 'dec' }), (p) => {
      const [a, b] = (p.expr ?? []).filter((t) => t.t === 'n').map((t) => Number((t as { v: string }).v));
      expect(p.fields[0].answer).toBe(a > b ? '>' : a < b ? '<' : '=');
    });
    each((r) => genCompare(r, { range: 'frac' }), (p) => {
      const [a, b] = (p.expr ?? []).filter((t) => t.t === 'f') as { n: number; d: number }[];
      const c = a.n * b.d - b.n * a.d;
      expect(p.fields[0].answer).toBe(c > 0 ? '>' : c < 0 ? '<' : '=');
    });
    expect(toKanjiNum(320000000)).toBe('3億2000万');
    expect(toKanjiNum(50003)).toBe('5万3');
  });
  it('単位: 換算した答えが正しい', () => {
    const R: Record<string, number> = { mm: 1, cm: 10, m: 1000, km: 1_000_000, mL: 1, dL: 100, L: 1000, g: 1, kg: 1000, t: 1_000_000, 秒: 1, 分: 60, 時間: 3600 };
    each((r) => genUnit(r, { groups: ['length', 'km', 'volume', 'weight', 'time'] }), (p) => {
      // 左辺と右辺を基本の単位にそろえてくらべる
      const toks = p.expr!;
      const eqi = toks.findIndex((t) => t.t === 'op' && t.v === '=');
      let left = 0, right = 0, pend = 0;
      toks.slice(0, eqi).forEach((t) => (t.t === 'n' ? (pend = Number(t.v)) : t.t === 'txt' ? (left += pend * R[t.v]) : null));
      toks.slice(eqi + 1).forEach((t) => (t.t === 'box' ? (pend = Number(p.fields[t.field ?? 0].answer)) : t.t === 'txt' ? (right += pend * R[t.v]) : null));
      expect(right).toBe(left);
    });
  });
  it('□を使った式: □に答えを入れると式が成り立つ', () => {
    each((r) => genBox(r, { ops: ['+', '-', '×', '÷'], max: 100 }), (p) => {
      const v = p.expr!.map((t) => (t.t === 'box' ? p.fields[0].answer : t.t === 'n' || t.t === 'op' ? t.v : ''));
      const [a, op, b, , c] = v;
      const A = Number(a), B = Number(b), C = Number(c);
      const res = op === '+' ? A + B : op === '−' ? A - B : op === '×' ? A * B : A / B;
      expect(res).toBe(C);
      expect(Number(p.fields[0].answer)).toBeGreaterThan(0);
    });
  });
  it('文章題: 式の答えとこたえが合う', () => {
    each((r) => genWord(r, { ops: ['+', '-', '×', '÷', 'r'], max: 100 }), (p) => {
      const t = p.expr!.filter((x) => x.t === 'n').map((x) => Number((x as { v: string }).v));
      const op = (p.expr!.find((x) => x.t === 'op') as { v: string }).v;
      const [a, b, c, rem] = t;
      if (op === '+') expect(a + b).toBe(c);
      if (op === '−') expect(a - b).toBe(c);
      if (op === '×') expect(a * b).toBe(c);
      if (op === '÷') expect(b * c + (rem ?? 0)).toBe(a);
      expect(Number(p.fields[0].answer)).toBe(c);
      expect(p.text).toMatch(/[。？]$/);
    });
  });
});

describe('シード（同じプリントの再現）', () => {
  it('同じ設定とシードなら同じ問題、シードを変えると別の問題', () => {
    for (const t of TOPICS.filter((x) => x.gen)) {
      const s = { ...defaultSettings('abc123'), topic: t.id, count: 30 };
      const a = generate(s), b = generate(structuredClone(s));
      expect(JSON.stringify(a)).toBe(JSON.stringify(b));
      expect(a).toHaveLength(30);
      const c = generate({ ...s, seed: 'zzz999' });
      expect(JSON.stringify(c)).not.toBe(JSON.stringify(a));
    }
  });
  it('問題数を増やしても、最初の問題は変わらない', () => {
    const s = { ...defaultSettings('keep'), topic: 'kuku' as const, count: 10 };
    const ten = generate(s);
    const fifty = generate({ ...s, count: 50 });
    expect(JSON.stringify(fifty.slice(0, 10))).toBe(JSON.stringify(ten));
  });
  it('1 枚の中で同じ問題をなるべく重ねない', () => {
    for (const seed of SEEDS.slice(0, 50)) {
      const s = { ...defaultSettings(seed), topic: 'add' as const, count: 20 };
      s.opts = { ...s.opts, add: { da: 2, db: 2, carry: 'any' } };
      const keys = generate(s).map((p) => p.key);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
  it('すべてのレベルで問題が作れて、自分の答えで採点すると全問正解（6 シード × 30 問）', () => {
    for (const l of ALL_LEVELS) {
      for (const seed of ['a', 'b', 'c', 'd', 'e', 'f']) {
        const s = { ...defaultSettings(seed), topic: l.topic, count: 30 };
        s.opts = { ...s.opts, [l.topic]: l.opts };
        for (const layout of ['expr', 'hissan'] as const) {
          const ps = generate({ ...s, layout: { ...s.layout, [l.topic]: layout } });
          expect(ps).toHaveLength(30);
          ps.forEach(selfCheck);
        }
      }
    }
  });
});
