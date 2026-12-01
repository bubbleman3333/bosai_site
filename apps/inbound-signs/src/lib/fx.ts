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

/** 円 → 外貨 */
export function convert(yen: number, yenPerUnit: number): number {
  return yen / yenPerUnit;
}

const INTL_LOCALE: Record<string, string> = { ja: 'ja-JP', en: 'en-US', 'zh-Hans': 'zh-CN', 'zh-Hant': 'zh-TW', ko: 'ko-KR', th: 'th-TH', vi: 'vi-VN' };

/** 「≈ $6.45」の金額部分。小数桁は通貨の既定（KRW・VND は 0 桁） */
export function formatFx(yen: number, rate: FxRate, lang: string): string {
  return new Intl.NumberFormat(INTL_LOCALE[lang] ?? 'en-US', { style: 'currency', currency: rate.code }).format(convert(yen, rate.yenPerUnit));
}

const LANG_CURRENCY: Record<string, CurrencyCode> = { en: 'USD', 'zh-Hans': 'CNY', 'zh-Hant': 'TWD', ko: 'KRW', th: 'THB', vi: 'VND' };

/** 閲覧ページの通貨の初期値。言語に対応する通貨が設定されていなければ先頭 */
export function defaultCurrency(lang: string, fx: Fx): CurrencyCode {
  const want = LANG_CURRENCY[lang];
  return fx.rates.some((r) => r.code === want) ? want : fx.rates[0].code;
}
