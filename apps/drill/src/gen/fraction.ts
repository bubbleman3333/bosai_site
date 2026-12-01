/** 分数: 約分・通分・同じ分母／ちがう分母のたし算ひき算・かけ算・わり算 */
import { add, commonDenominator, div, formatFrac, frac, gcd, mul, reduce, sub, toMixed, type Frac } from '../lib/frac.ts';
import type { Rng } from '../lib/rng.ts';
import type { Problem, Tok } from './types.ts';

export type FracOpts = {
  kind: 'reduce' | 'common' | 'addSame' | 'subSame' | 'addDiff' | 'subDiff' | 'mul' | 'div';
  /** 答えが 1 より大きくなってもよい（帯分数・仮分数） */
  improper: boolean;
  /** 問題に帯分数を使う */
  mixed: boolean;
};

const fTok = (f: Frac, mixed = false): Tok => {
  if (f.d === 1) return { t: 'n', v: String(f.n) };
  if (mixed && f.n >= f.d) {
    const m = toMixed(f);
    return m.n === 0 ? { t: 'n', v: String(m.w) } : { t: 'f', n: m.n, d: m.d, w: m.w };
  }
  return { t: 'f', n: f.n, d: f.d };
};
const op = (v: string): Tok => ({ t: 'op', v });
const box = (field = 0): Tok => ({ t: 'box', field });

/** 真分数（既約）。分母は dMin〜dMax */
function proper(rng: Rng, dMin: number, dMax: number): Frac {
  for (;;) {
    const d = rng.int(dMin, dMax);
    const n = rng.int(1, d - 1);
    if (gcd(n, d) === 1) return frac(n, d);
  }
}

export function genFrac(rng: Rng, o: FracOpts): Problem {
  const mixed = o.mixed;
  switch (o.kind) {
    case 'reduce': {
      const base = proper(rng, 2, 9);
      const k = rng.int(2, 6);
      const f = frac(base.n * k, base.d * k);
      return {
        view: 'expr',
        text: '約分しましょう',
        expr: [fTok(f), op('='), box()],
        fields: [{ answer: formatFrac(base), kind: 'frac' }],
        tag: '約分',
        key: `fr:${f.n}/${f.d}`,
      };
    }
    case 'common': {
      let a = proper(rng, 2, 9), b = proper(rng, 2, 9);
      for (let i = 0; i < 50 && a.d === b.d; i++) b = proper(rng, 2, 9);
      if (a.d === b.d) b = frac(1, a.d === 2 ? 3 : 2);
      const [x, y] = commonDenominator(a, b);
      return {
        view: 'expr',
        text: '通分しましょう',
        expr: [fTok(a), op('，'), fTok(b), op('→'), box(0), op('，'), box(1)],
        fields: [
          { answer: `${x.n}/${x.d}`, kind: 'text' },
          { answer: `${y.n}/${y.d}`, kind: 'text' },
        ],
        tag: '通分',
        key: `fc:${a.n}/${a.d},${b.n}/${b.d}`,
      };
    }
    case 'addSame':
    case 'subSame': {
      // 同じ分母の計算は約分を習う前（3・4 年生）なので、答えの分数の部分がそのまま約分できない形になる問題だけ。
      // 問題の分数は「4/4」のような整数と同じ分数にしない
      let x = frac(1, 2), y = frac(1, 2), r = frac(1, 1), d = 2;
      for (let i = 0; i < 500; i++) {
        d = rng.int(3, 12);
        if (o.kind === 'addSame') {
          const maxSum = o.improper ? d * 3 - 1 : d;
          const n1 = rng.int(1, maxSum - 1);
          const n2 = rng.int(1, maxSum - n1);
          x = frac(n1, d); y = frac(n2, d);
        } else {
          const big = o.improper ? rng.int(d + 1, d * 3 - 1) : rng.int(2, d - 1);
          x = frac(big, d); y = frac(rng.int(1, big - 1), d);
        }
        if (x.n % d === 0 || y.n % d === 0) continue;
        if (!o.improper && (x.n > d || y.n > d)) continue;
        r = o.kind === 'addSame' ? frac(x.n + y.n, d) : frac(x.n - y.n, d);
        if (!o.improper && r.n > d) continue;
        const part = r.n % d;
        if (part !== 0 && gcd(part, d) !== 1) continue;
        break;
      }
      const ans = reduce(r);
      return {
        view: 'expr',
        expr: [fTok(x, mixed), op(o.kind === 'addSame' ? '+' : '−'), fTok(y, mixed), op('='), box()],
        fields: [{ answer: formatFrac(ans, mixed), kind: 'frac' }],
        tag: o.kind === 'addSame' ? '分数のたし算（同じ分母）' : '分数のひき算（同じ分母）',
        key: `fs:${x.n}/${d}${o.kind}${y.n}`,
      };
    }
    case 'addDiff':
    case 'subDiff': {
      let x = proper(rng, 2, 10), y = proper(rng, 2, 10);
      for (let i = 0; i < 50 && x.d === y.d; i++) y = proper(rng, 2, 10);
      if (o.improper || mixed) x = add(x, frac(rng.int(1, 2), 1));
      if (o.kind === 'subDiff' && x.n * y.d < y.n * x.d) [x, y] = [y, x];
      if (o.kind === 'subDiff' && x.n * y.d === y.n * x.d) x = add(x, frac(1, 1));
      const r = o.kind === 'addDiff' ? add(x, y) : sub(x, y);
      return {
        view: 'expr',
        expr: [fTok(x, mixed), op(o.kind === 'addDiff' ? '+' : '−'), fTok(y, mixed), op('='), box()],
        fields: [{ answer: formatFrac(r, mixed), kind: 'frac' }],
        tag: o.kind === 'addDiff' ? '分数のたし算（ちがう分母）' : '分数のひき算（ちがう分母）',
        key: `fd:${x.n}/${x.d}${o.kind}${y.n}/${y.d}`,
      };
    }
    case 'mul':
    case 'div': {
      const x = proper(rng, 2, 9);
      const y = rng.chance(0.25) ? frac(rng.int(2, 9), 1) : proper(rng, 2, 9);
      const r = o.kind === 'mul' ? mul(x, y) : div(x, y);
      return {
        view: 'expr',
        expr: [fTok(x), op(o.kind === 'mul' ? '×' : '÷'), fTok(y), op('='), box()],
        fields: [{ answer: formatFrac(reduce(r), mixed), kind: 'frac' }],
        tag: o.kind === 'mul' ? '分数のかけ算' : '分数のわり算',
        key: `fm:${x.n}/${x.d}${o.kind}${y.n}/${y.d}`,
      };
    }
  }
}
