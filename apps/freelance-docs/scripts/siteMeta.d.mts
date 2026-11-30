export const TITLE: string
export const DESCRIPTION: string
export function readSiteEnv(env: Record<string, string | undefined>): { siteUrl: string; noindex: boolean }
export function headTags(env: Record<string, string | undefined>): { tag: string; attrs: Record<string, string> }[]
export function renderTag(t: { tag: string; attrs: Record<string, string> }): string
export function robotsTxt(env: Record<string, string | undefined>): string
export function sitemapXml(env: Record<string, string | undefined>, lastmod: string): string | null
