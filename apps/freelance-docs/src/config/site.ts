/**
 * 公開時に差し替える設定（環境変数 VITE_*）。値はすべて公開してよいものだけ。
 * 未設定のときの振る舞いは DEPLOY.md と .env.example を参照。
 */
const env = import.meta.env

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

export const PLACEHOLDER = '【要記入】'

export type AnalyticsProvider = 'plausible' | 'cloudflare' | 'ga4'

export interface SiteConfig {
  siteUrl: string
  preregisterUrl: string
  analytics: { provider: AnalyticsProvider; id: string } | null
  operator: { name: string; address: string; phone: string; email: string }
  /** 運営者情報が1つでも未設定なら true（「雛形です」の帯を出す） */
  operatorIncomplete: boolean
  noindex: boolean
}

export function buildSiteConfig(e: Record<string, unknown>): SiteConfig {
  const provider = str(e.VITE_ANALYTICS_PROVIDER)
  const id = str(e.VITE_ANALYTICS_ID)
  const op = {
    name: str(e.VITE_OPERATOR_NAME),
    address: str(e.VITE_OPERATOR_ADDRESS),
    phone: str(e.VITE_OPERATOR_PHONE),
    email: str(e.VITE_CONTACT_EMAIL),
  }
  return {
    siteUrl: str(e.VITE_SITE_URL).replace(/\/+$/, ''),
    preregisterUrl: str(e.VITE_PREREGISTER_URL),
    analytics:
      (provider === 'plausible' || provider === 'cloudflare' || provider === 'ga4') && id ? { provider, id } : null,
    operator: op,
    operatorIncomplete: Object.values(op).some((v) => v === ''),
    // 既定は noindex。明示的に "false" を指定したときだけ検索に載せる
    noindex: str(e.VITE_NOINDEX).toLowerCase() !== 'false',
  }
}

export const SITE = buildSiteConfig(env as unknown as Record<string, unknown>)

export const orPlaceholder = (v: string) => v || PLACEHOLDER
