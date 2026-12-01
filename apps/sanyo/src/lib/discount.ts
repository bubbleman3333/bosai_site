/** 割引・値引き・ポイント還元（整数円、率は有理数） */
import { add, divRound, mul, rat, sub, type Rat, type Rounding } from './num.ts';

/** 割引の 1 段: ◯% オフ・◯割引・◯円引き */
export type Step = { kind: 'pct' | 'wari' | 'yen'; value: Rat };

const ONE = rat(1n);

/** 割引率（0〜1 の有理数）に直す。円引きは price に対する率 */
export function stepRate(s: Step, price: number): Rat {
  if (s.kind === 'pct') return mul(s.value, rat(1n, 100n));
  if (s.kind === 'wari') return mul(s.value, rat(1n, 10n));
  return price > 0 ? rat(s.value.n, s.value.d * BigInt(price)) : rat(0n);
}

export type DiscountResult = {
  price: number;
  /** 各段のあとの価格 */
  stages: Array<{ step: Step; before: number; off: number; after: number }>;
  final: number;
  off: number;
  /** 元値に対する合計の割引率（有理数、0〜1） */
  offRate: Rat;
  /** 割引率を単純に足した値（「30% + 10% = 40%」の誤解の比較用） */
  naiveRate: Rat;
  points: number;
  /** ポイントを差し引いた実質価格 */
  real: number;
  realRate: Rat;
};

/**
 * 元値に割引を順に適用する。各段の値引き額 = 直前の価格 × 率 を端数処理（円引きはそのまま）。
 * ポイントは最終価格 × 還元率（端数切り捨て、一般的な付与方法）。
 */
export function discount(price: number, steps: Step[], rounding: Rounding, pointPct: Rat | null): DiscountResult {
  let cur = price;
  const stages: DiscountResult['stages'] = [];
  let naive = rat(0n);
  for (const step of steps) {
    let off: number;
    if (step.kind === 'yen') {
      off = Math.min(cur, Number(divRound(step.value.n, step.value.d, 'round')));
      naive = add(naive, stepRate(step, price));
    } else {
      const r = stepRate(step, price);
      off = Number(divRound(BigInt(cur) * r.n, r.d, rounding));
      naive = add(naive, r);
    }
    off = Math.max(0, Math.min(cur, off));
    stages.push({ step, before: cur, off, after: cur - off });
    cur -= off;
  }
  const points = pointPct ? Math.max(0, Number(divRound(BigInt(cur) * pointPct.n, pointPct.d * 100n, 'floor'))) : 0;
  const real = cur - points;
  const off = price - cur;
  return {
    price,
    stages,
    final: cur,
    off,
    offRate: price > 0 ? rat(BigInt(off), BigInt(price)) : rat(0n),
    naiveRate: naive,
    points,
    real,
    realRate: price > 0 ? rat(BigInt(price - real), BigInt(price)) : rat(0n),
  };
}

/**
 * 割引後の価格と割引率から元値を逆算する。値引き額の端数処理で同じ割引後価格になる元値が複数あるときは全部返す。
 * 例: 30% オフで 700 円 → 1,000 円
 */
export function originalPrice(sale: number, rate: Rat, rounding: Rounding): { exact: Rat; candidates: number[] } {
  const keep = sub(ONE, rate); // 1 − 割引率
  if (keep.n <= 0n) return { exact: rat(0n), candidates: [] };
  const exact = rat(BigInt(sale) * keep.d, keep.n);
  const guess = Number(exact.n / exact.d);
  const out: number[] = [];
  for (let p = Math.max(0, guess - 3); p <= guess + 3; p++) {
    const off = Number(divRound(BigInt(p) * rate.n, rate.d, rounding));
    if (p - off === sale) out.push(p);
  }
  return { exact, candidates: out };
}
