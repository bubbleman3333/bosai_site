export type PlatformId = 'mercari' | 'rakuma' | 'yahoo';
export type Rounding = 'floor' | 'round' | 'ceil';
export type Plan = 'free' | 'pro';

export interface PlatformConfig {
  id: PlatformId;
  name: string;
  /** 料率（千分率の整数）。10% = 100、4.5% = 45 */
  feePermille: number;
  rounding: Rounding;
}

export interface ShippingPreset {
  id: string;
  name: string;
  amount: number;
  platform: PlatformId | 'all';
  builtin: boolean;
  /** 公式で金額を確認できていない初期値 */
  unverified?: boolean;
}

export interface Settings {
  schemaVersion: 1;
  plan: Plan;
  platforms: PlatformConfig[];
  shippingPresets: ShippingPreset[];
  defaultPlatform: PlatformId;
  sellerPaysShipping: boolean;
}

export interface HistoryEntry {
  id: string;
  savedAt: string;
  platform: PlatformId;
  memo: string;
  price: number;
  cost: number;
  shipping: number;
  otherCost: number;
  fee: number;
  payout: number;
  profit: number;
  marginPermille: number;
}

export interface Waitlist {
  email: string;
  registeredAt: string;
  source: string;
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
