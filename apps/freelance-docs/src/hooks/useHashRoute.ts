import { useEffect, useState } from 'react'

export const ROUTES = ['terms', 'invoice', 'regnum', 'transitional', 'about'] as const
export type Route = (typeof ROUTES)[number]

const parse = (): Route => {
  const h = window.location.hash.replace(/^#\/?/, '')
  return (ROUTES as readonly string[]).includes(h) ? (h as Route) : 'terms'
}

export function useHashRoute(): Route {
  const [route, setRoute] = useState<Route>(parse)
  useEffect(() => {
    const on = () => {
      setRoute(parse())
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', on)
    return () => window.removeEventListener('hashchange', on)
  }, [])
  return route
}
