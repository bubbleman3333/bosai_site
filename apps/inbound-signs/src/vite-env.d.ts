/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 各アプリの置き場所（「ほかの無料ツール」のリンク先。既定 /bosai_site/） */
  readonly VITE_APPS_ROOT?: string;
  /** 本番 URL（https://…/）。canonical・OGP・sitemap・QR のベース URL に使う */
  readonly VITE_SITE_URL?: string;
  /** 'true' のときだけ検索エンジンに載せる */
  readonly VITE_ALLOW_INDEXING?: string;
  /** 事前登録フォーム（外部）の URL */
  readonly VITE_PREREGISTER_URL?: string;
  /** 計測スクリプトの URL（未設定なら計測なし） */
  readonly VITE_ANALYTICS_SRC?: string;
  /** 計測スクリプトに付ける属性（JSON） */
  readonly VITE_ANALYTICS_ATTRS?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
