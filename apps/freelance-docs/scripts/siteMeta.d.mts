export interface Faq {
  q: string
  a: string
}
export interface SitePage {
  id: string
  path: string
  route: string
  name: string
  title: string
  description: string
  h1: string
  lead: string
  sections: { h: string; body: string[] }[]
  steps: string[]
  faq: Faq[]
}
export type Env = Record<string, string | undefined>
export const ALL_PAGES: SitePage[]
export const TOP: SitePage
export const TITLE: string
export const DESCRIPTION: string
export function esc(s: string): string
export function readSiteEnv(env: Env): { siteUrl: string; base: string; noindex: boolean }
export function headTags(env: Env, page?: SitePage): { tag: string; attrs: Record<string, string> }[]
export function renderTag(t: { tag: string; attrs: Record<string, string> }): string
export function structuredData(env: Env, page: SitePage): Record<string, unknown>[]
export function pageHead(env: Env, page: SitePage): string
export function heroHtml(page: SitePage, base: string): string
export function seoBodyHtml(page: SitePage, base: string): string
export function renderPage(template: string, page: SitePage, env: Env): string
export function robotsTxt(env: Env): string
export function sitemapXml(env: Env, lastmod: string): string | null
