import { useEffect, useState } from 'react'
import { isBizKind, isDocKind, type DocKind } from '../lib/docKinds'

/** 固定のルート（#/list など） */
export const ROUTES = [
  'home',
  'list',
  'stats',
  'terms',
  'regnum',
  'transitional',
  'relief',
  'gensen',
  'book',
  'settings',
  'about',
  'legal/terms',
  'legal/privacy',
  'legal/tokushoho',
] as const
export type StaticRoute = (typeof ROUTES)[number]

export type Route =
  | { name: StaticRoute }
  | { name: 'new'; kind: Exclude<DocKind, 'terms'> }
  | { name: 'doc'; id: string }

/** 旧版の URL（ブックマーク）を新しいルートに読み替える */
const LEGACY: Record<string, string> = { invoice: 'new/invoice', history: 'list' }

/** ランディングページ（/seikyusho/ など）で、ハッシュが無いときに開く画面 */
export function defaultRoute(): string {
  if (typeof document === 'undefined') return 'home'
  return document.getElementById('root')?.dataset.route || 'home'
}

export function parseRoute(hash: string, fallback = 'home'): Route {
  let h = hash.replace(/^#\/?/, '').replace(/\/+$/, '')
  if (!h) h = fallback
  h = LEGACY[h] ?? h
  const m = /^new\/([a-z]+)$/.exec(h)
  if (m && isDocKind(m[1]) && m[1] !== 'terms') return { name: 'new', kind: m[1] as Exclude<DocKind, 'terms'> }
  const d = /^doc\/([\w-]{1,80})$/.exec(h)
  if (d) return { name: 'doc', id: d[1] }
  if ((ROUTES as readonly string[]).includes(h)) return { name: h as StaticRoute }
  return h === fallback ? { name: 'home' } : parseRoute('', fallback)
}

export const routeKey = (r: Route) => (r.name === 'new' ? `new/${r.kind}` : r.name === 'doc' ? `doc/${r.id}` : r.name)

export function navigate(to: string) {
  window.location.hash = `#/${to}`
}

/** 画面を移さずに URL だけ書き換える（新規の書類を保存したとき） */
export function replaceRoute(to: string) {
  history.replaceState(history.state, '', `#/${to}`)
}

export function useHashRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash, defaultRoute()))
  useEffect(() => {
    const on = () => {
      setRoute(parseRoute(window.location.hash, defaultRoute()))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}

export { isBizKind }
