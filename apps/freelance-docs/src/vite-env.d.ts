/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 各アプリの置き場所（「ほかの無料ツール」のリンク先。既定 /bosai_site/） */
  readonly VITE_APPS_ROOT?: string
  /** 事前登録フォームの外部URL（未設定なら「公開時に受付を開始します」と表示） */
  readonly VITE_PREREGISTER_URL?: string
}
