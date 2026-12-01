/**
 * 料率・送料・最低価格の初期値を 1 か所にまとめた設定。
 * 画面の「基準日」「公式で確認を」の注意もここの値を使う。利用者は「設定」で上書きできる（端末内に保存）。
 *
 * 料率は Chrome 拡張（apps/chrome-ext/src/core/platforms.ts）と同じ値。
 * 送料は実装時（2026-11）にこの環境から公式ページを再確認できなかったため、すべて「要確認」の印を付けている。
 */
import type { PlatformConfig, PlatformId, ShippingMethod } from './types.ts';

export const MAX_PRICE = 9_999_999;

/** 料率・送料の初期値の基準日 */
export const DEFAULTS_AS_OF = '2026-11';
export const DEFAULTS_AS_OF_LABEL = '2026 年 11 月';

export const PLATFORM_IDS: PlatformId[] = ['mercari', 'rakuma', 'yahoo'];

export const DEFAULT_PLATFORMS: PlatformConfig[] = [
  { id: 'mercari', name: 'メルカリ', feePermille: 100, rounding: 'floor', minPrice: 300 },
  { id: 'rakuma', name: '楽天ラクマ', feePermille: 100, rounding: 'floor', minPrice: 300 },
  { id: 'yahoo', name: 'Yahoo!フリマ', feePermille: 50, rounding: 'floor', minPrice: 100 },
];

/** ラクマは販売実績で料率が変わるため選択肢を出す（千分率） */
export const RAKUMA_RATE_CHOICES = [45, 60, 70, 80, 90, 100];

/** 各社の公式ヘルプ（確認用のリンク。ページからは通信しない、ただのリンク） */
export const OFFICIAL_LINKS: Record<PlatformId, { fee: string; ship: string }> = {
  mercari: { fee: 'https://help.jp.mercari.com/', ship: 'https://jp.mercari.com/' },
  rakuma: { fee: 'https://fril.jp/', ship: 'https://fril.jp/' },
  yahoo: { fee: 'https://paypayfleamarket.yahoo.co.jp/', ship: 'https://paypayfleamarket.yahoo.co.jp/' },
};

const m = (platform: PlatformId, service: string, id: string, name: string, kind: string, amount: number, size: string): ShippingMethod => ({
  id: `${platform}-${id}`,
  platform,
  service,
  name,
  kind,
  amount,
  size,
  unverified: true,
});

const RAKU = 'らくらくメルカリ便';
const YUYU = 'ゆうゆうメルカリ便';
const RKM = 'かんたんラクマパック';
const OTE = 'おてがる配送';

/** 送料の初期値（すべて要確認）。設定画面で金額を直せる */
export const DEFAULT_SHIPPING: ShippingMethod[] = [
  m('mercari', YUYU, 'yupacket-post-mini', 'ゆうパケットポストmini', 'post-mini', 160, '専用封筒・厚さ約 2cm'),
  m('mercari', RAKU, 'nekopos', 'ネコポス', 'nekopos', 210, 'A4・厚さ 3cm・1kg まで'),
  m('mercari', YUYU, 'yupacket-post', 'ゆうパケットポスト', 'post', 215, '専用箱など・厚さ 3cm・2kg まで'),
  m('mercari', YUYU, 'yupacket', 'ゆうパケット', 'yupacket', 230, 'A4・厚さ 3cm・1kg まで'),
  m('mercari', YUYU, 'yupacket-plus', 'ゆうパケットプラス（箱代込）', 'plus', 520, '専用箱・厚さ 7cm・2kg まで'),
  m('mercari', RAKU, 'compact', '宅急便コンパクト（箱代込）', 'compact', 520, '専用箱'),
  m('mercari', RAKU, 'takkyubin-60', '宅急便 60 サイズ', 'size60', 750, '3 辺 60cm・2kg まで'),
  m('mercari', RAKU, 'takkyubin-80', '宅急便 80 サイズ', 'size80', 850, '3 辺 80cm・5kg まで'),
  m('mercari', RAKU, 'takkyubin-100', '宅急便 100 サイズ', 'size100', 1050, '3 辺 100cm・10kg まで'),
  m('mercari', RAKU, 'takkyubin-120', '宅急便 120 サイズ', 'size120', 1200, '3 辺 120cm・15kg まで'),

  m('rakuma', RKM, 'yupacket', 'ゆうパケット', 'yupacket', 180, 'A4・厚さ 3cm・1kg まで'),
  m('rakuma', RKM, 'nekopos', 'ネコポス', 'nekopos', 200, 'A4・厚さ 3cm・1kg まで'),
  m('rakuma', RKM, 'yupacket-plus', 'ゆうパケットプラス（箱代込）', 'plus', 445, '専用箱・厚さ 7cm・2kg まで'),
  m('rakuma', RKM, 'compact', '宅急便コンパクト（箱代込）', 'compact', 600, '専用箱'),
  m('rakuma', RKM, 'takkyubin-60', '宅急便 60 サイズ', 'size60', 730, '3 辺 60cm・2kg まで'),
  m('rakuma', RKM, 'takkyubin-80', '宅急便 80 サイズ', 'size80', 840, '3 辺 80cm・5kg まで'),
  m('rakuma', RKM, 'takkyubin-100', '宅急便 100 サイズ', 'size100', 1050, '3 辺 100cm・10kg まで'),

  m('yahoo', OTE, 'yupacket', 'ゆうパケット', 'yupacket', 175, 'A4・厚さ 3cm・1kg まで'),
  m('yahoo', OTE, 'nekopos', 'ネコポス', 'nekopos', 200, 'A4・厚さ 3cm・1kg まで'),
  m('yahoo', OTE, 'yupacket-post', 'ゆうパケットポスト', 'post', 175, '専用箱など・厚さ 3cm・2kg まで'),
  m('yahoo', OTE, 'yupacket-plus', 'ゆうパケットプラス（箱代込）', 'plus', 445, '専用箱・厚さ 7cm・2kg まで'),
  m('yahoo', OTE, 'compact', '宅急便コンパクト（箱代込）', 'compact', 520, '専用箱'),
  m('yahoo', OTE, 'takkyubin-60', '宅急便 60 サイズ', 'size60', 750, '3 辺 60cm・2kg まで'),
  m('yahoo', OTE, 'takkyubin-80', '宅急便 80 サイズ', 'size80', 850, '3 辺 80cm・5kg まで'),
  m('yahoo', OTE, 'takkyubin-100', '宅急便 100 サイズ', 'size100', 1050, '3 辺 100cm・10kg まで'),
];

/** Chrome 拡張のストアの URL（ビルド時の VITE_CHROME_EXT_URL）。空のあいだは「近日公開」 */
export const CHROME_EXT_URL: string = (import.meta.env?.VITE_CHROME_EXT_URL as string | undefined) ?? '';
