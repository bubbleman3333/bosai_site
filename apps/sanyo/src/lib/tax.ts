/** 消費税の計算（すべて整数円） */
import { divRound, type Rounding } from './num.ts';

/** 税抜 → 税込（外税）。消費税 = 税抜 × 税率 を端数処理 */
export function fromExclusive(base: number, rate: number, mode: Rounding) {
  const tax = Number(divRound(BigInt(base) * BigInt(rate), 100n, mode));
  return { base, tax, total: base + tax };
}

/** 税込 → 税抜（内税）。内消費税 = 税込 × 税率 ÷ (100 + 税率) を端数処理し、税抜 = 税込 − 内消費税 */
export function fromInclusive(total: number, rate: number, mode: Rounding) {
  const tax = Number(divRound(BigInt(total) * BigInt(rate), BigInt(100 + rate), mode));
  return { base: total - tax, tax, total };
}

/**
 * 税込 total になる税抜価格（外税で税抜 × 税率を端数処理したとき）をすべて返す。
 * 例: 10%・切り捨てで税込 110 円 → [100]、税込 111 円 → [101]。存在しない税込額もある（空配列）
 */
export function exclusiveCandidates(total: number, rate: number, mode: Rounding): number[] {
  if (total < 0) return [];
  const guess = Number((BigInt(total) * 100n) / BigInt(100 + rate));
  const out: number[] = [];
  for (let p = Math.max(0, guess - 2); p <= guess + 2; p++) if (fromExclusive(p, rate, mode).total === total) out.push(p);
  return out;
}

export type TaxItem = { name: string; price: number; qty: number; rate: number };
export type TaxMode = 'exclusive' | 'inclusive';

export type RateGroup = {
  rate: number;
  /** 品目の金額（単価 × 数量）の合計。外税なら税抜、内税なら税込 */
  sum: number;
  base: number;
  tax: number;
  total: number;
  count: number;
};

export type InvoiceResult = {
  groups: RateGroup[];
  base: number;
  tax: number;
  total: number;
  /** 品目ごとに端数処理して合計した場合の消費税（インボイスでは認められない方法。比較用） */
  perItemTax: number;
  lines: Array<TaxItem & { amount: number; lineTax: number }>;
};

/**
 * 複数品目の合計（インボイス制度のルール: 1 枚の請求書・レシートにつき、税率ごとに 1 回だけ端数処理）。
 * 税率 8%・10% の混在に対応。品目ごとに端数処理した場合の合計も比較用に返す。
 */
export function invoice(items: TaxItem[], mode: TaxMode, rounding: Rounding): InvoiceResult {
  const lines = items.map((it) => {
    const amount = it.price * it.qty;
    const lineTax = mode === 'exclusive' ? fromExclusive(amount, it.rate, rounding).tax : fromInclusive(amount, it.rate, rounding).tax;
    return { ...it, amount, lineTax };
  });
  const rates = [...new Set(lines.map((l) => l.rate))].sort((a, b) => b - a);
  const groups: RateGroup[] = rates.map((rate) => {
    const ls = lines.filter((l) => l.rate === rate);
    const sum = ls.reduce((a, l) => a + l.amount, 0);
    const r = mode === 'exclusive' ? fromExclusive(sum, rate, rounding) : fromInclusive(sum, rate, rounding);
    return { rate, sum, base: r.base, tax: r.tax, total: r.total, count: ls.length };
  });
  return {
    groups,
    base: groups.reduce((a, g) => a + g.base, 0),
    tax: groups.reduce((a, g) => a + g.tax, 0),
    total: groups.reduce((a, g) => a + g.total, 0),
    perItemTax: lines.reduce((a, l) => a + l.lineTax, 0),
    lines,
  };
}
