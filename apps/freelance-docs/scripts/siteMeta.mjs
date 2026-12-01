// index.html に差し込むメタタグと、robots.txt・sitemap.xml の中身を作る（vite.config.ts と gen-static.mjs から使う）
export const TITLE = 'フリーランス取引書類キット（試作版）'
export const DESCRIPTION =
  'フリーランス新法の取引条件明示書と適格請求書（インボイス）を作成・チェックし、登録番号の形式確認、経過措置・2割/3割特例の計算ができます。入力内容は端末の外に送りません。'

const esc = (s) => s.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;')

export function readSiteEnv(env) {
  return {
    siteUrl: (env.VITE_SITE_URL ?? '').trim().replace(/\/+$/, ''),
    noindex: (env.VITE_NOINDEX ?? '').trim().toLowerCase() !== 'false',
  }
}

/** @returns {{tag:string, attrs:Record<string,string>}[]} */
export function headTags(env) {
  const { siteUrl, noindex } = readSiteEnv(env)
  const meta = (attrs) => ({ tag: 'meta', attrs })
  const link = (attrs) => ({ tag: 'link', attrs })
  const tags = [
    meta({ name: 'description', content: DESCRIPTION }),
    meta({ name: 'theme-color', content: '#0F1F3D' }),
    meta({ property: 'og:title', content: TITLE }),
    meta({ property: 'og:description', content: DESCRIPTION }),
    meta({ property: 'og:type', content: 'website' }),
    meta({ property: 'og:locale', content: 'ja_JP' }),
    meta({ name: 'twitter:card', content: 'summary_large_image' }),
    link({ rel: 'manifest', href: './manifest.webmanifest' }),
    link({ rel: 'apple-touch-icon', href: './apple-touch-icon.png' }),
  ]
  if (noindex) tags.push(meta({ name: 'robots', content: 'noindex, nofollow' }))
  if (siteUrl) {
    tags.push(
      meta({ property: 'og:url', content: `${siteUrl}/` }),
      meta({ property: 'og:image', content: `${siteUrl}/ogp.png` }),
      meta({ name: 'twitter:image', content: `${siteUrl}/ogp.png` }),
      link({ rel: 'canonical', href: `${siteUrl}/` }),
    )
  }
  return tags
}

export const renderTag = (t) => `<${t.tag} ${Object.entries(t.attrs).map(([k, v]) => `${k}="${esc(v)}"`).join(' ')} />`

export function robotsTxt(env) {
  const { siteUrl, noindex } = readSiteEnv(env)
  if (noindex) return 'User-agent: *\nDisallow: /\n'
  return `User-agent: *\nAllow: /\n${siteUrl ? `Sitemap: ${siteUrl}/sitemap.xml\n` : ''}`
}

/** ハッシュルーティングのため、載せるのはトップ1件のみ */
export function sitemapXml(env, lastmod) {
  const { siteUrl, noindex } = readSiteEnv(env)
  if (!siteUrl || noindex) return null
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${esc(siteUrl)}/</loc><lastmod>${lastmod}</lastmod></url>\n</urlset>\n`
}
