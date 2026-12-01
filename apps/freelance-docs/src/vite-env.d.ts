/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** 事前登録フォームの外部URL（未設定なら「公開時に受付を開始します」と表示） */
  readonly VITE_PREREGISTER_URL?: string
}
