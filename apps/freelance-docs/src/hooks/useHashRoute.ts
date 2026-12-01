import { useEffect, useState } from 'react'

export const ROUTES = [
  'terms',
  'invoice',
  'regnum',
  'transitional',
  'relief',
  'book',
  'history',
  'about',
  'legal/terms',
  'legal/privacy',
  'legal/tokushoho',
] as const
export type Route = (typeof ROUTES)[number]

export function parseRoute(hash: string): Route {
  const h = hash.replace(/^#\/?/, '').replace(/\/+$/, '')
  return (ROUTES as readonly string[]).includes(h) ? (h as Route) : 'terms'
}

export function navigate(route: Route) {
  window.location.hash = `#/${route}`
}

export function useHashRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseRoute(window.location.hash))
  useEffect(() => {
    const on = () => {
      setRoute(parseRoute(window.location.hash))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}
