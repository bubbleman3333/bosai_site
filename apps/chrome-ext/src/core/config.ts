export const FREE_HISTORY_LIMIT = 10;
export const FREE_PRESET_LIMIT = 3;
export const MAX_PRICE = 9_999_999;

/** 将来の事前登録フォーム（Google フォーム等）。空なら端末内保存のみ。 */
export const PRO_WAITLIST_URL = '';

/** 料率・送料の初期値の基準日 */
export const DEFAULTS_AS_OF = '2026-11';

export const PRO_PRICE = {
  main: '買い切り 1,480 円',
  early: '先行登録者は 980 円',
  alt: '月額 300 円／年額 2,400 円 の案も検討中',
};

export const WAITLIST_SOURCES = [
  'compare',
  'reverse',
  'csv',
  'history',
  'preset',
  'footer',
] as const;
export type WaitlistSource = (typeof WAITLIST_SOURCES)[number];
