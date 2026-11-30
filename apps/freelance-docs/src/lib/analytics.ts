import { SITE, type SiteConfig } from '../config/site'

/**
 * 計測タグの差し込み口。プロバイダ未設定なら何もしない（外部スクリプトを読み込まない）。
 * 送るのはイベント名だけで、入力内容は引数として受け取れない設計にしている。
 */
export const ANALYTICS_EVENTS = ['prereg_click', 'print_click', 'terms_to_invoice', 'csv_export'] as const
export type AnalyticsEvent = (typeof ANALYTICS_EVENTS)[number]

export interface ScriptSpec {
  src: string
  attrs: Record<string, string>
}

/** プロバイダごとに読み込むスクリプト（純粋関数。テスト用） */
export function analyticsScript(cfg: SiteConfig['analytics']): ScriptSpec | null {
  if (!cfg) return null
  switch (cfg.provider) {
    case 'plausible':
      return { src: 'https://plausible.io/js/script.js', attrs: { 'data-domain': cfg.id } }
    case 'cloudflare':
      return { src: 'https://static.cloudflareinsights.com/beacon.min.js', attrs: { 'data-cf-beacon': JSON.stringify({ token: cfg.id }) } }
    case 'ga4':
      return { src: `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(cfg.id)}`, attrs: {} }
  }
}

type Sink = (event: AnalyticsEvent) => void
let sink: Sink | null = null

/** テストで送信内容を捕まえるための差し替え口 */
export function setAnalyticsSink(s: Sink | null) {
  sink = s
}

type W = Window & { plausible?: (e: string) => void; dataLayer?: unknown[]; gtag?: (...a: unknown[]) => void }

export function initAnalytics(cfg: SiteConfig['analytics'] = SITE.analytics): boolean {
  const spec = analyticsScript(cfg)
  if (!spec || typeof document === 'undefined') return false
  const s = document.createElement('script')
  s.defer = true
  s.src = spec.src
  for (const [k, v] of Object.entries(spec.attrs)) s.setAttribute(k, v)
  document.head.appendChild(s)
  const w = window as W
  if (cfg!.provider === 'ga4') {
    w.dataLayer = w.dataLayer ?? []
    // インラインスクリプトを使わずに gtag を用意する（CSP の script-src 'self' を保つため）
    w.gtag = function gtag() {
      // eslint-disable-next-line prefer-rest-params
      w.dataLayer!.push(arguments)
    }
    w.gtag('js', new Date())
    w.gtag('config', cfg!.id, { anonymize_ip: true })
  }
  sink = (event) => {
    if (cfg!.provider === 'plausible') w.plausible?.(event)
    else if (cfg!.provider === 'ga4') w.gtag?.('event', event)
    // Cloudflare Web Analytics はページビューのみ（カスタムイベントは送らない）
  }
  return true
}

/** イベント名だけを送る。未設定なら何もしない */
export function track(event: AnalyticsEvent): void {
  if (!(ANALYTICS_EVENTS as readonly string[]).includes(event)) return
  try {
    sink?.(event)
  } catch {
    /* 計測の失敗で操作を止めない */
  }
}
