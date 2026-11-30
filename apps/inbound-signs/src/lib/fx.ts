// 価格の参考換算（店舗が手入力した固定レート）。外部からレートは取得しない。

export const CURRENCIES = ['USD', 'EUR', 'GBP', 'AUD', 'CNY', 'TWD', 'HKD', 'KRW', 'THB', 'SGD', 'VND'] as const;
export type CurrencyCode = (typeof CURRENCIES)[number];
export const MAX_CURRENCIES = 3;
export const RATE_MIN = 0.0001;
export const RATE_MAX = 100000;

export interface FxRate {
  code: CurrencyCode;
  yenPerUnit: number; // 1 単位あたりの円
}

export interface Fx {
  asOf: string; // YYYY-MM-DD
  rates: FxRate[];
}

export function isCurrency(v: unknown): v is CurrencyCode {
  return typeof v === 'string' && (CURRENCIES as readonly string[]).includes(v);
}

/** 有効数字 6 桁に丸める */
export function round6(n: number): number {
  return Number(n.toPrecision(6));
}

export function isValidRate(v: unknown): v is number {
  return typeof v === 'number' && Number.isFinite(v) && v >= RATE_MIN && v <= RATE_MAX;
}

export function isIsoDate(v: unknown): v is string {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const d = new Date(`${v}T00:00:00Z`);
  return !Number.isNaN(d.getTime()) && d.toISOString().slice(0, 10) === v;
}

/** 不正な通貨・レートを捨て、重複を除き、最大 3 通貨にする。1 つも残らなければ null */
export function normalizeFx(input: unknown): Fx | null {
  if (typeof input !== 'object' || input === null) return null;
  const o = input as { asOf?: unknown; rates?: unknown };
  if (!isIsoDate(o.asOf) || !Array.isArray(o.rates)) return null;
  const seen = new Set<string>();
  const rates: FxRate[] = [];
  for (const r of o.rates) {
    if (typeof r !== 'object' || r === null) continue;
    const { code, yenPerUnit } = r as { code?: unknown; yenPerUnit?: unknown };
    if (!isCurrency(code) || seen.has(code) || !isValidRate(yenPerUnit)) continue;
    seen.add(code);
    rates.push({ code, yenPerUnit: round6(yenPerUnit) });
    if (rates.length >= MAX_CURRENCIES) break;
  }
  return rates.length ? { asOf: o.asOf, rates } : null;
}
