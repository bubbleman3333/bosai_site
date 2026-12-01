/**
 * おすすめグッズ枠の個別リンクの上書き表（カテゴリ名 → 各社の商品 URL）。
 * 書かれていないカテゴリは src/lib/affiliate.ts の検索リンクになる。初期は空。
 * 例: 'モバイルバッテリー': { amazon: 'https://www.amazon.co.jp/dp/XXXXXXXXXX?tag=xxx-22' },
 */
export const AFFILIATE_OVERRIDES: Record<string, { amazon?: string; rakuten?: string }> = {};
