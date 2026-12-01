/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_SITE_URL?: string;
  readonly VITE_BASE?: string;
  /** 各アプリの置き場所（「ほかの無料ツール」のリンク先。既定 /bosai_site/） */
  readonly VITE_APPS_ROOT?: string;
}
