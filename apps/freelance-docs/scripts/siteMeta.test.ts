import { describe, expect, it } from 'vitest'
import { ALL_PAGES, TOP, headTags, heroHtml, pageHead, readSiteEnv, renderPage, renderTag, robotsTxt, seoBodyHtml, sitemapXml, structuredData } from './siteMeta.mjs'

const has = (env: Record<string, string>, key: string) => headTags(env).some((t) => Object.values(t.attrs).includes(key))
const PROD = { VITE_SITE_URL: 'https://example.com/app/', VITE_NOINDEX: 'false' }

describe('公開用メタ情報', () => {
  it('既定は noindex、URL を含むタグは出さない', () => {
    expect(headTags({}).find((t) => t.attrs.name === 'robots')?.attrs.content).toBe('noindex, nofollow')
    expect(has({}, 'og:url')).toBe(false)
    expect(has({}, 'canonical')).toBe(false)
    expect(has({}, 'og:title')).toBe(true)
    expect(robotsTxt({})).toBe('User-agent: *\nDisallow: /\n')
    expect(sitemapXml({}, '2026-11-30')).toBeNull()
  })
  it('公開 URL のパスを base にする', () => {
    expect(readSiteEnv(PROD)).toEqual({ siteUrl: 'https://example.com/app', base: '/app/', noindex: false })
    expect(readSiteEnv({}).base).toBe('/')
    expect(readSiteEnv({ VITE_BASE: 'x' }).base).toBe('/x/')
    expect(readSiteEnv({ VITE_SITE_URL: 'not a url' }).base).toBe('/')
  })
  it('ページごとの canonical・OGP', () => {
    const p = ALL_PAGES.find((x) => x.path === 'seikyusho/')!
    const tags = headTags(PROD, p).map(renderTag).join('\n')
    expect(tags).toContain('<link rel="canonical" href="https://example.com/app/seikyusho/" />')
    expect(tags).toContain('<meta property="og:image" content="https://example.com/app/ogp.png" />')
    expect(tags).toContain('index, follow')
    expect(robotsTxt(PROD)).toContain('Sitemap: https://example.com/app/sitemap.xml')
  })
  it('sitemap にトップと用途別ページをすべて載せる', () => {
    const xml = sitemapXml(PROD, '2026-12-01')!
    expect(xml.match(/<loc>/g)).toHaveLength(ALL_PAGES.length)
    expect(xml).toContain('<loc>https://example.com/app/</loc>')
    expect(xml).toContain('<loc>https://example.com/app/gensen-keisan/</loc>')
    expect(sitemapXml({ VITE_SITE_URL: 'https://example.com' }, '2026-11-30')).toBeNull()
  })
  it('構造化データ: トップは WebApplication、用途別はパンくず。どちらも FAQ', () => {
    expect(structuredData(PROD, TOP).map((x) => x['@type'])).toEqual(['WebApplication', 'FAQPage'])
    const ld = structuredData(PROD, ALL_PAGES[1])
    expect(ld.map((x) => x['@type'])).toEqual(['BreadcrumbList', 'FAQPage'])
    expect(JSON.stringify(ld[0])).toContain('https://example.com/app/mitsumorisho/')
    expect(pageHead(PROD, TOP)).toContain('<script type="application/ld+json">')
    expect(pageHead(PROD, { ...TOP, faq: [{ q: '</script>', a: 'x' }] })).not.toContain('"</script>')
  })
  it('ページの文言: タイトル・説明は重複せず、FAQ は3件以上', () => {
    expect(new Set(ALL_PAGES.map((p) => p.title)).size).toBe(ALL_PAGES.length)
    expect(new Set(ALL_PAGES.map((p) => p.description)).size).toBe(ALL_PAGES.length)
    expect(new Set(ALL_PAGES.map((p) => p.path)).size).toBe(ALL_PAGES.length)
    for (const p of ALL_PAGES) {
      expect(p.faq.length).toBeGreaterThanOrEqual(3)
      expect(p.description.length).toBeLessThanOrEqual(160)
    }
    expect(ALL_PAGES.map((p) => p.path)).toEqual(expect.arrayContaining(['mitsumorisho/', 'seikyusho/', 'ryoshusho/', 'nohinsho/', 'gensen-keisan/', 'invoice-seikyusho/']))
  })
  it('静的な本文とパンくず', () => {
    expect(heroHtml(TOP, '/app/')).not.toContain('パンくず')
    expect(heroHtml(ALL_PAGES[1], '/app/')).toContain('<a href="/app/">')
    const body = seoBodyHtml(ALL_PAGES[1], '/app/')
    expect(body).toContain('よくある質問')
    const related = body.slice(body.indexOf('id="related-h"'), body.indexOf('</nav>'))
    expect(related.match(/<li><a /g)).toHaveLength(ALL_PAGES.length - 1)
    // ページ下部の「ほかの無料ツール」（全ツールの入口と関連ツール。既定の置き場所は /bosai_site/）
    expect(body).toContain('<a href="/bosai_site/tools/">')
    expect(seoBodyHtml(ALL_PAGES[1], '/app/', '/x/')).toContain('<a href="/x/sanyo/">')
  })
  it('テンプレートを埋める', () => {
    const html = renderPage('<head><!--HEAD--></head><div id="seo-hero"><!--HERO--></div><div id="root" data-route="home"></div><!--SEO_BODY-->', ALL_PAGES[1], PROD)
    expect(html).toContain('data-route="new/quote"')
    expect(html).toContain('<h1 id="hero-h">見積書を無料で作成</h1>')
    expect(html).not.toContain('<!--')
  })
  it('属性値はエスケープする', () => {
    expect(renderTag({ tag: 'meta', attrs: { content: '"<x>&' } })).toBe('<meta content="&quot;&lt;x&gt;&amp;" />')
  })
})
