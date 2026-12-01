// HTML の head（title・canonical・OGP・構造化データ）、ランディングの静的な本文、robots.txt・sitemap.xml を作る。
// vite.config.ts（ビルド時）とテストから使う。DOM に触れない純粋な関数だけ。
import { ALL_PAGES, PRIVACY_TEXT, SITE_NAME, TOP } from './pages.mjs'
import { DEFAULT_APPS_ROOT, normalizeAppsRoot, otherToolsSectionHtml } from '../src/config/otherTools.ts'

export { ALL_PAGES, TOP }
export const TITLE = TOP.title
export const DESCRIPTION = TOP.description

export const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
const jsonLd = (o) => JSON.stringify(o).replace(/</g, '\\u003c')

export function readSiteEnv(env) {
  const siteUrl = (env.VITE_SITE_URL ?? '').trim().replace(/\/+$/, '')
  let base = (env.VITE_BASE ?? '').trim()
  if (!base && siteUrl) {
    try {
      base = new URL(siteUrl).pathname
    } catch {
      base = '/'
    }
  }
  if (!base) base = '/'
  if (!base.startsWith('/')) base = `/${base}`
  if (!base.endsWith('/')) base += '/'
  return { siteUrl, base, noindex: (env.VITE_NOINDEX ?? '').trim().toLowerCase() !== 'false' }
}

/** @returns {{tag:string, attrs:Record<string,string>}[]} 全ページ共通のメタタグ（ページ固有のものは pageHead） */
export function headTags(env, page = TOP) {
  const { siteUrl, noindex } = readSiteEnv(env)
  const meta = (attrs) => ({ tag: 'meta', attrs })
  const link = (attrs) => ({ tag: 'link', attrs })
  const tags = [
    meta({ name: 'description', content: page.description }),
    meta({ property: 'og:title', content: page.title }),
    meta({ property: 'og:description', content: page.description }),
    meta({ property: 'og:type', content: page.path ? 'article' : 'website' }),
    meta({ property: 'og:site_name', content: SITE_NAME }),
    meta({ property: 'og:locale', content: 'ja_JP' }),
    meta({ name: 'twitter:card', content: 'summary_large_image' }),
  ]
  tags.push(meta({ name: 'robots', content: noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large' }))
  if (siteUrl) {
    const url = `${siteUrl}/${page.path}`
    tags.push(
      meta({ property: 'og:url', content: url }),
      meta({ property: 'og:image', content: `${siteUrl}/ogp.png` }),
      meta({ property: 'og:image:width', content: '1200' }),
      meta({ property: 'og:image:height', content: '630' }),
      meta({ name: 'twitter:image', content: `${siteUrl}/ogp.png` }),
      link({ rel: 'canonical', href: url }),
    )
  }
  return tags
}

export const renderTag = (t) => `<${t.tag} ${Object.entries(t.attrs).map(([k, v]) => `${k}="${esc(v)}"`).join(' ')} />`

/** 構造化データ（トップは WebApplication、用途別ページはパンくず。どちらも FAQPage） */
export function structuredData(env, page) {
  const { siteUrl } = readSiteEnv(env)
  const top = `${siteUrl}/`
  const ld = []
  if (page.id === 'top') {
    ld.push({
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: SITE_NAME,
      url: top,
      description: page.description,
      applicationCategory: 'BusinessApplication',
      operatingSystem: 'Web ブラウザ（iOS・Android・PC）',
      inLanguage: 'ja',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'JPY' },
    })
  } else {
    ld.push({
      '@context': 'https://schema.org',
      '@type': 'BreadcrumbList',
      itemListElement: [
        { '@type': 'ListItem', position: 1, name: SITE_NAME, item: top },
        { '@type': 'ListItem', position: 2, name: page.name, item: `${siteUrl}/${page.path}` },
      ],
    })
  }
  ld.push({
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: page.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  })
  return ld
}

export function pageHead(env, page) {
  return [`<title>${esc(page.title)}</title>`, ...headTags(env, page).map(renderTag), ...structuredData(env, page).map((x) => `<script type="application/ld+json">${jsonLd(x)}</script>`)].join('\n    ')
}

export function heroHtml(page, base) {
  const crumb =
    page.id === 'top'
      ? ''
      : `<nav class="crumbs" aria-label="パンくずリスト"><ol><li><a href="${base}">${esc(SITE_NAME)}</a></li><li aria-current="page">${esc(page.name)}</li></ol></nav>`
  return `${crumb}<h1 id="hero-h">${esc(page.h1)}</h1><p class="lead">${esc(page.lead)}</p>`
}

export function seoBodyHtml(page, base, appsRoot = DEFAULT_APPS_ROOT) {
  const sections = page.sections
    .map((s, i) => `<section class="seo-block" aria-labelledby="sec-${i}-h"><h2 id="sec-${i}-h">${esc(s.h)}</h2>${s.body.map((b) => `<p>${esc(b)}</p>`).join('')}</section>`)
    .join('\n')
  const steps = page.steps.map((s) => `<li>${esc(s)}</li>`).join('')
  const faq = page.faq.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('')
  const links = ALL_PAGES.filter((x) => x.id !== page.id)
    .map((x) => `<li><a href="${base}${x.path}">${esc(x.id === 'top' ? `${SITE_NAME}（トップ）` : x.name)}</a></li>`)
    .join('')
  return `${sections}
<section class="seo-block" aria-labelledby="howto-h"><h2 id="howto-h">使い方</h2><ol class="howto">${steps}</ol></section>
<section class="seo-block" aria-labelledby="privacy-h"><h2 id="privacy-h">入力した内容は外部に送信しません</h2><p>${esc(PRIVACY_TEXT)}</p></section>
<section class="seo-block" aria-labelledby="faq-h"><h2 id="faq-h">よくある質問</h2><div class="faq">${faq}</div></section>
<nav class="seo-block related" aria-labelledby="related-h"><h2 id="related-h">ほかの書類・計算</h2><ul>${links}</ul></nav>
${otherToolsSectionHtml(appsRoot)}`
}

/** index.html のプレースホルダーを埋めて、そのページの HTML にする */
export function renderPage(template, page, env) {
  const { base } = readSiteEnv(env)
  return template
    .replace('<!--HEAD-->', pageHead(env, page))
    .replace('<!--HERO-->', heroHtml(page, base))
    .replace('<!--SEO_BODY-->', seoBodyHtml(page, base, normalizeAppsRoot(env.VITE_APPS_ROOT)))
    .replace(/data-route="[^"]*"/, `data-route="${esc(page.route)}"`)
}

export function robotsTxt(env) {
  const { siteUrl, noindex } = readSiteEnv(env)
  if (noindex) return 'User-agent: *\nDisallow: /\n'
  return `User-agent: *\nAllow: /\n${siteUrl ? `Sitemap: ${siteUrl}/sitemap.xml\n` : ''}`
}

/** トップと用途別ページを載せる（アプリ内の画面はハッシュなので載せない） */
export function sitemapXml(env, lastmod) {
  const { siteUrl, noindex } = readSiteEnv(env)
  if (!siteUrl || noindex) return null
  const urls = ALL_PAGES.map((p) => `  <url><loc>${esc(siteUrl)}/${p.path}</loc><lastmod>${lastmod}</lastmod></url>`).join('\n')
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`
}
