/**
 * プラン定義（上限・レート・機能）。料金・枚数・機能の唯一の情報源（PLAN-phase2 §B）。
 * LP の料金表・docs のプラン表は /api/plans から描画し、README の表はテストで突き合わせる。
 */
export type PlanId = 'demo' | 'free' | 'hobby' | 'pro' | 'business';

export interface PlanFeatures {
  /** 2 倍解像度（scale=2） */
  scale2: boolean;
  /** ロゴ・背景・アバター画像の URL 指定 */
  images: boolean;
  /** 署名付き URL（任意で使用） */
  signedUrls: boolean;
  /** 署名の必須化・許可ドメイン制限 */
  signedOnly: boolean;
  /** カスタムテンプレ（JSON 定義）の登録 */
  customTemplates: boolean;
}

export type FeatureKey = keyof PlanFeatures;

export interface Plan {
  id: PlanId;
  name: string;
  /** 月額（税込・円）。デモは null */
  priceJpy: number | null;
  /** 月間上限（新規レンダリング枚数）。null は月間上限なし（デモは日次上限） */
  monthly: number | null;
  /** 日次上限（デモのみ） */
  daily: number | null;
  /** 分間レート（新規レンダリングと debug に掛かる） */
  perMinute: number;
  watermark: boolean;
  features: PlanFeatures;
}

export type Plans = Record<PlanId, Plan>;

const F = (o: Partial<PlanFeatures>): PlanFeatures => ({
  scale2: false,
  images: false,
  signedUrls: false,
  signedOnly: false,
  customTemplates: false,
  ...o,
});

export const DEFAULT_PLANS: Plans = {
  demo: { id: 'demo', name: 'デモ（キー無し）', priceJpy: null, monthly: null, daily: 100, perMinute: 20, watermark: true, features: F({}) },
  free: { id: 'free', name: 'Free', priceJpy: 0, monthly: 1000, daily: null, perMinute: 10, watermark: true, features: F({ signedUrls: true }) },
  hobby: {
    id: 'hobby', name: 'Hobby', priceJpy: 980, monthly: 10_000, daily: null, perMinute: 60, watermark: false,
    features: F({ scale2: true, images: true, signedUrls: true }),
  },
  pro: {
    id: 'pro', name: 'Pro', priceJpy: 2980, monthly: 100_000, daily: null, perMinute: 300, watermark: false,
    features: F({ scale2: true, images: true, signedUrls: true, signedOnly: true, customTemplates: true }),
  },
  business: {
    id: 'business', name: 'Business', priceJpy: 9800, monthly: 500_000, daily: null, perMinute: 600, watermark: false,
    features: F({ scale2: true, images: true, signedUrls: true, signedOnly: true, customTemplates: true }),
  },
};

/** 機能の表示名と実装状況。未実装（false）は LP・docs で「近日」と表示する */
export const FEATURES: Record<FeatureKey, { label: string; implemented: boolean }> = {
  scale2: { label: '2 倍解像度（scale=2）', implemented: true },
  images: { label: 'ロゴ・背景画像の URL 指定', implemented: false },
  signedUrls: { label: '署名付き URL', implemented: true },
  signedOnly: { label: '署名の必須化・許可ドメイン制限', implemented: true },
  customTemplates: { label: 'カスタムテンプレ（JSON 定義）', implemented: false },
};

/** 全プラン共通の機能（表示用） */
export const COMMON_FEATURES = ['全テンプレート', '色・フォントの指定', '日本語組版（禁則・文節改行・自動縮小）'];

/** 機能が使えるか（未実装の機能は常に使えない扱い） */
export function hasFeature(plan: Plan, f: FeatureKey): boolean {
  return plan.features[f] && FEATURES[f].implemented;
}

/** プラン定義の一部を上書き（テスト用） */
export function withOverrides(overrides: Partial<Record<PlanId, Partial<Plan>>> = {}): Plans {
  const out = { ...DEFAULT_PLANS };
  for (const [id, o] of Object.entries(overrides) as Array<[PlanId, Partial<Plan>]>) out[id] = { ...out[id], ...o };
  return out;
}

/** /api/plans の形 */
export function plansJson(plans: Plans) {
  return {
    plans: Object.values(plans).map((p) => ({
      id: p.id,
      name: p.name,
      priceJpy: p.priceJpy,
      monthly: p.monthly,
      daily: p.daily,
      perMinute: p.perMinute,
      watermark: p.watermark,
      features: p.features,
    })),
    features: FEATURES,
    common: COMMON_FEATURES,
    notes: [
      '数えるのは新規レンダリングのみ（キャッシュヒット・304・debug・エラーは数えない）。',
      '分間レートは新規レンダリングと debug=1 にだけ掛かる。',
      '有料プランの決済は未開始（事前登録のみ）。',
    ],
  };
}

/** API キーの KV 上の値 */
export interface KeyRecord {
  id: string;
  plan: PlanId;
  active: boolean;
  /** 署名用の秘密値（og_sec_ + 32 桁）。発行時のみ利用者に表示 */
  secret?: string;
  /** true なら sig の無いリクエストを 401 にする（Pro 以上） */
  requireSignature?: boolean;
  /** Referer / Origin のホスト名がこの一覧に無ければ 403（空なら制限なし。Pro 以上）。`*.example.com` 可 */
  allowedOrigins?: string[];
  email?: string;
  createdAt?: string;
}

export const KEY_RE = /^og_live_[A-Za-z0-9_]{16,40}$/;
