/** 公開先の絶対 URL（末尾スラッシュなし） */
export const SITE_URL: string = (import.meta.env.VITE_SITE_URL as string | undefined) || 'https://example.com';
/** ベースパス（vite の base） */
export const BASE: string = import.meta.env.BASE_URL || '/';
