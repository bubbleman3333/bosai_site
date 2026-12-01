'use strict';
// 販売まわりの設定。公開前にここを埋める。
// - GUMROAD_PRODUCT_ID: Gumroad の商品ページ → Content → License key の欄に出る product_id。
//   空のあいだは、設定画面のライセンス欄が「準備中」になる。
// - PURCHASE_URL: 購入ページ（例 https://xxxx.gumroad.com/l/hikidashi）。空なら購入ボタンを出さない。
// - LICENSE_MAX_USES: 1 つのキーを有効にできる回数（0 なら無制限）。
const config = {
  GUMROAD_PRODUCT_ID: '',
  PURCHASE_URL: '',
  LICENSE_VERIFY_URL: 'https://api.gumroad.com/v2/licenses/verify',
  LICENSE_MAX_USES: 5,
};

/** 開発・テスト時（パッケージ化していないとき）だけ、環境変数で差し替えられる。 */
function resolveConfig({ isPackaged = true, env = process.env } = {}) {
  if (isPackaged) return { ...config };
  return {
    ...config,
    GUMROAD_PRODUCT_ID: env.HIKIDASHI_GUMROAD_PRODUCT_ID ?? config.GUMROAD_PRODUCT_ID,
    PURCHASE_URL: env.HIKIDASHI_PURCHASE_URL ?? config.PURCHASE_URL,
    LICENSE_VERIFY_URL: env.HIKIDASHI_LICENSE_VERIFY_URL ?? config.LICENSE_VERIFY_URL,
  };
}

module.exports = { config, resolveConfig };
