import type { PlatformConfig, PlatformId, ShippingPreset } from './types';

export const PLATFORM_IDS: PlatformId[] = ['mercari', 'rakuma', 'yahoo'];

export const DEFAULT_PLATFORMS: PlatformConfig[] = [
  { id: 'mercari', name: 'メルカリ', feePermille: 100, rounding: 'floor' },
  { id: 'rakuma', name: '楽天ラクマ', feePermille: 100, rounding: 'floor' },
  { id: 'yahoo', name: 'Yahoo!フリマ', feePermille: 50, rounding: 'floor' },
];

/** ラクマは販売実績で料率が変わるため選択肢を出す（千分率） */
export const RAKUMA_RATE_CHOICES = [45, 60, 70, 80, 90, 100];

/**
 * 送料プリセットの初期値。
 * 実装時（2026-11）にこの環境から公式ページへ到達できず金額を再確認できなかったため、
 * 計画書の値を「要確認（unverified）」として入れている。設定画面で編集できる。
 */
export const DEFAULT_SHIPPING_PRESETS: ShippingPreset[] = [
  { id: 'none', name: '送料なし／購入者負担', amount: 0, platform: 'all', builtin: true },
  { id: 'nekopos', name: 'ネコポス', amount: 210, platform: 'mercari', builtin: true, unverified: true },
  { id: 'yupacket-post-mini', name: 'ゆうパケットポストmini', amount: 160, platform: 'mercari', builtin: true, unverified: true },
  { id: 'yupacket', name: 'ゆうパケット', amount: 230, platform: 'mercari', builtin: true, unverified: true },
  { id: 'compact', name: '宅急便コンパクト（箱代込）', amount: 520, platform: 'mercari', builtin: true, unverified: true },
  { id: 'takkyubin-60', name: '宅急便 60 サイズ', amount: 750, platform: 'mercari', builtin: true, unverified: true },
  { id: 'takkyubin-80', name: '宅急便 80 サイズ', amount: 850, platform: 'mercari', builtin: true, unverified: true },
];

export function isPlatformId(v: unknown): v is PlatformId {
  return typeof v === 'string' && (PLATFORM_IDS as string[]).includes(v);
}

export function presetsFor(presets: ShippingPreset[], platform: PlatformId): ShippingPreset[] {
  return presets.filter((p) => p.platform === 'all' || p.platform === platform);
}
