import { afterEach, describe, expect, it } from 'vitest'
import { buildSiteConfig } from '../config/site'
import { ANALYTICS_EVENTS, analyticsScript, initAnalytics, setAnalyticsSink, track, type AnalyticsEvent } from './analytics'

afterEach(() => setAnalyticsSink(null))

describe('analytics', () => {
  it('未設定なら何も読み込まない', () => {
    expect(analyticsScript(null)).toBeNull()
    expect(initAnalytics(null)).toBe(false)
    expect(() => track('print_click')).not.toThrow()
  })
  it('プロバイダごとのスクリプト', () => {
    expect(analyticsScript({ provider: 'plausible', id: 'example.com' })).toEqual({ src: 'https://plausible.io/js/script.js', attrs: { 'data-domain': 'example.com' } })
    expect(analyticsScript({ provider: 'cloudflare', id: 'tok' })?.attrs['data-cf-beacon']).toBe('{"token":"tok"}')
    expect(analyticsScript({ provider: 'ga4', id: 'G-1' })?.src).toContain('G-1')
  })
  it('送るのはイベント名だけで、入力値は渡せない', () => {
    const sent: unknown[][] = []
    setAnalyticsSink((...args) => sent.push(args))
    for (const e of ANALYTICS_EVENTS) track(e)
    // 型で禁止しているが、実行時に余計な引数を渡されても sink には届かない
    ;(track as unknown as (e: string, p: unknown) => void)('csv_export', { clientName: '株式会社サンプル' })
    ;(track as unknown as (e: string) => void)('株式会社サンプル')
    expect(sent).toEqual([...ANALYTICS_EVENTS.map((e) => [e]), ['csv_export']])
    expect(JSON.stringify(sent)).not.toContain('サンプル')
  })
  it('許可していないイベント名は送らない', () => {
    const sent: AnalyticsEvent[] = []
    setAnalyticsSink((e) => sent.push(e))
    ;(track as unknown as (e: string) => void)('page_input')
    expect(sent).toEqual([])
  })
})

describe('buildSiteConfig', () => {
  it('既定は noindex・計測なし・運営者未記入', () => {
    const c = buildSiteConfig({})
    expect(c).toMatchObject({ noindex: true, analytics: null, operatorIncomplete: true, siteUrl: '' })
  })
  it('値の整形', () => {
    const c = buildSiteConfig({
      VITE_SITE_URL: 'https://example.com/',
      VITE_NOINDEX: 'false',
      VITE_ANALYTICS_PROVIDER: 'plausible',
      VITE_ANALYTICS_ID: 'example.com',
      VITE_OPERATOR_NAME: '山田花子',
      VITE_OPERATOR_ADDRESS: '東京都',
      VITE_OPERATOR_PHONE: '03-0000-0000',
      VITE_CONTACT_EMAIL: 'a@example.com',
    })
    expect(c).toMatchObject({ siteUrl: 'https://example.com', noindex: false, operatorIncomplete: false, analytics: { provider: 'plausible', id: 'example.com' } })
  })
  it('未知のプロバイダや ID なしは計測しない', () => {
    expect(buildSiteConfig({ VITE_ANALYTICS_PROVIDER: 'unknown', VITE_ANALYTICS_ID: 'x' }).analytics).toBeNull()
    expect(buildSiteConfig({ VITE_ANALYTICS_PROVIDER: 'ga4' }).analytics).toBeNull()
  })
})
