/// <reference types="vite/client" />
interface ImportMetaEnv {
  readonly VITE_SITE_URL: string;
  readonly VITE_CONTACT_EMAIL?: string;
  readonly VITE_ADS_ENABLED?: string;
  readonly VITE_ADSENSE_CLIENT?: string;
  readonly VITE_ADSENSE_SLOT?: string;
  /** vite.config.ts が VITE_APPS_ROOT をそろえて入れる */
  readonly VITE_APPS_ROOT_NORM?: string;
}
