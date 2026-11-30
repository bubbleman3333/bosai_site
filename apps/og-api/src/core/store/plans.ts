/** プラン定義（上限・レート・機能） */
export type PlanId = 'demo' | 'free' | 'hobby' | 'pro' | 'business';

export interface Plan {
  id: PlanId;
  name: string;
  /** 月間上限（新規レンダリング枚数）。null は月間上限なし（デモは日次上限） */
  monthly: number | null;
  /** 日次上限（デモのみ） */
  daily: number | null;
  /** 分間レート */
  perMinute: number;
  watermark: boolean;
  scale2: boolean;
  priceJpy: number;
}

export type Plans = Record<PlanId, Plan>;

export const DEFAULT_PLANS: Plans = {
  demo: { id: 'demo', name: 'デモ（キー無し）', monthly: null, daily: 100, perMinute: 20, watermark: true, scale2: false, priceJpy: 0 },
  free: { id: 'free', name: 'Free', monthly: 1000, daily: null, perMinute: 10, watermark: true, scale2: false, priceJpy: 0 },
  hobby: { id: 'hobby', name: 'Hobby', monthly: 10_000, daily: null, perMinute: 60, watermark: false, scale2: true, priceJpy: 980 },
  pro: { id: 'pro', name: 'Pro', monthly: 100_000, daily: null, perMinute: 300, watermark: false, scale2: true, priceJpy: 2980 },
  business: { id: 'business', name: 'Business', monthly: 500_000, daily: null, perMinute: 600, watermark: false, scale2: true, priceJpy: 9800 },
};

/** プラン定義の一部を上書き（テスト用） */
export function withOverrides(overrides: Partial<Record<PlanId, Partial<Plan>>> = {}): Plans {
  const out = { ...DEFAULT_PLANS };
  for (const [id, o] of Object.entries(overrides) as Array<[PlanId, Partial<Plan>]>) out[id] = { ...out[id], ...o };
  return out;
}

/** API キーの KV 上の値 */
export interface KeyRecord {
  id: string;
  plan: PlanId;
  active: boolean;
}

export const KEY_RE = /^og_live_[A-Za-z0-9_]{16,40}$/;
