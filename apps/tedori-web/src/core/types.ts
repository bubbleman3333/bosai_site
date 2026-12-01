/** 型（Chrome 拡張 apps/chrome-ext/src/core/types.ts から複製し、Web 版の分を足したもの） */
export type PlatformId = 'mercari' | 'rakuma' | 'yahoo';
export type Rounding = 'floor' | 'round' | 'ceil';

export interface PlatformConfig {
  id: PlatformId;
  name: string;
  /** 料率（千分率の整数）。10% = 100、4.5% = 45 */
  feePermille: number;
  rounding: Rounding;
  /** 出品できる最低価格（円） */
  minPrice: number;
}

export interface CalcInput {
  price: number;
  cost: number;
  shipping: number;
  otherCost: number;
  sellerPaysShipping: boolean;
}

export interface CalcResult {
  fee: number;
  /** 計算に使った送料（購入者負担なら 0） */
  shipping: number;
  payout: number;
  profit: number;
  /** 利益率（千分率の整数）。497 = 49.7% */
  marginPermille: number;
  isLoss: boolean;
}

/** 配送方法（各社の匿名配送）。kind が同じものは「同じ大きさの配送方法」として各社で比べる */
export interface ShippingMethod {
  id: string;
  platform: PlatformId;
  /** 配送サービス名（らくらくメルカリ便 など） */
  service: string;
  name: string;
  kind: string;
  amount: number;
  /** 大きさ・厚さの目安 */
  size: string;
  /** 公式で金額を確認できていない初期値 */
  unverified: boolean;
}
