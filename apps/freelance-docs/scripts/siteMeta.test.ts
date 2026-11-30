import { describe, expect, it } from 'vitest'
import { headTags, renderTag, robotsTxt, sitemapXml } from './siteMeta.mjs'

const has = (env: Record<string, string>, key: string) => headTags(env).some((t) => Object.values(t.attrs).includes(key))

describe('公開用メタ情報', () => {
  it('既定は noindex、URL を含むタグは出さない', () => {
    expect(has({}, 'robots')).toBe(true)
    expect(has({}, 'og:url')).toBe(false)
    expect(has({}, 'canonical')).toBe(false)
    expect(has({}, 'og:title')).toBe(true)
    expect(robotsTxt({})).toBe('User-agent: *\nDisallow: /\n')
    expect(sitemapXml({}, '2026-11-30')).toBeNull()
  })
  it('URL ありで公開する設定', () => {
    const env = { VITE_SITE_URL: 'https://example.com/', VITE_NOINDEX: 'false' }
    expect(has(env, 'robots')).toBe(false)
    const tags = headTags(env).map(renderTag).join('\n')
    expect(tags).toContain('<meta property="og:url" content="https://example.com/" />')
    expect(tags).toContain('<meta property="og:image" content="https://example.com/ogp.png" />')
    expect(tags).toContain('<link rel="canonical" href="https://example.com/" />')
    expect(robotsTxt(env)).toContain('Sitemap: https://example.com/sitemap.xml')
    expect(sitemapXml(env, '2026-11-30')).toContain('<loc>https://example.com/</loc>')
  })
  it('URL ありでも noindex なら sitemap は作らない', () => {
    expect(sitemapXml({ VITE_SITE_URL: 'https://example.com' }, '2026-11-30')).toBeNull()
    expect(has({ VITE_SITE_URL: 'https://example.com' }, 'og:url')).toBe(true)
  })
  it('属性値はエスケープする', () => {
    expect(renderTag({ tag: 'meta', attrs: { content: '"<x>&' } })).toBe('<meta content="&quot;&lt;x>&amp;" />')
  })
})
