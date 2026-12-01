import type { QuizDefinition, TypeDef } from '../quizzes/types.ts';
import { OSHIKATSU_JA } from '../quizzes/oshikatsu/ja.ts';
import { ogDir, quizPrefix } from '../quizzes/paths.ts';
import { SITE_CATCH, SITE_NAME } from '../data/site.ts';
import { t } from './i18n.ts';

export { SITE_CATCH, SITE_NAME };
export const MARKER = '<!--SHINDAN_META-->';

export function escapeHtml(s: string): string {
  return s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface PageMeta {
  title: string;
  description: string;
  /** 絶対 URL（canonical・og:url） */
  url: string;
  /** 絶対 URL の 1200×630 画像 */
  image: string;
  type: 'website' | 'article';
  /** html の lang 属性 */
  lang?: string;
  siteName?: string;
  locale?: string;
  /** 例: "noindex,follow" */
  robots?: string;
  /** hreflang の対応ページ */
  alternates?: { hreflang: string; href: string }[];
  /** 構造化データ（JSON-LD） */
  jsonLd?: object;
  /** false で canonical・og:url を出さない（404 用） */
  canonical?: boolean;
  /** #app の中に書き出す静的な本文（JS が動くと描き直される） */
  body?: string;
}

function metaTags(m: PageMeta): string {
  const e = escapeHtml;
  const tags = [
    `<title>${e(m.title)}</title>`,
    `<meta name="description" content="${e(m.description)}" />`,
    ...(m.robots ? [`<meta name="robots" content="${e(m.robots)}" />`] : []),
    ...(m.canonical === false ? [] : [`<link rel="canonical" href="${e(m.url)}" />`]),
    ...(m.alternates ?? []).map((a) => `<link rel="alternate" hreflang="${e(a.hreflang)}" href="${e(a.href)}" />`),
    `<meta property="og:site_name" content="${e(m.siteName ?? SITE_NAME)}" />`,
    `<meta property="og:title" content="${e(m.title)}" />`,
    `<meta property="og:description" content="${e(m.description)}" />`,
    ...(m.canonical === false ? [] : [`<meta property="og:url" content="${e(m.url)}" />`]),
    `<meta property="og:image" content="${e(m.image)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:type" content="${m.type}" />`,
    `<meta property="og:locale" content="${e(m.locale ?? 'ja_JP')}" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${e(m.title)}" />`,
    `<meta name="twitter:description" content="${e(m.description)}" />`,
    `<meta name="twitter:image" content="${e(m.image)}" />`,
  ];
  if (m.jsonLd) {
    // </script> を閉じられないよう < をエスケープ
    tags.push(`<script type="application/ld+json">${JSON.stringify(m.jsonLd).replace(/</g, '\\u003c')}</script>`);
  }
  return tags.join('\n    ');
}

/** テンプレート内の既存 <title> を取り除き、目印コメントをメタタグに置き換える */
export function renderHtml(template: string, m: PageMeta): string {
  let html = template.replace(/<title>[\s\S]*?<\/title>\s*/i, '');
  if (!html.includes(MARKER)) throw new Error('SHINDAN_META marker not found in template');
  if (m.lang) html = html.replace(/<html lang="[^"]*"/, `<html lang="${escapeHtml(m.lang)}"`);
  if (m.body) html = html.replace('<div id="app"></div>', () => `<div id="app">${m.body}</div>`);
  return html.replace(MARKER, () => metaTags(m));
}

const elementNames = (type: TypeDef, def: QuizDefinition) => {
  const el = Object.fromEntries(def.elements.map((x) => [x.key, x.name]));
  return { main: el[type.main], sub: el[type.sub] };
};

const ogLocale = (def: QuizDefinition) => (def.locale === 'en' ? 'en_US' : 'ja_JP');

/** root は SITE_URL + BASE の絶対 URL（末尾スラッシュあり）。例: https://example.com/ */
export function typeMeta(type: TypeDef, root: string, def: QuizDefinition = OSHIKATSU_JA): PageMeta {
  const site = def.title;
  return {
    title: t(def.ui.metaTitleType, { name: type.name, site }),
    description: t(def.ui.metaDescType, { catch: type.catch, site, meta: def.meta, ...elementNames(type, def) }),
    url: `${root}${quizPrefix(def)}t/${type.id}/`,
    image: `${root}${ogDir(def)}${type.id}.png`,
    type: 'article',
    lang: def.ui.htmlLang,
    siteName: site,
    locale: ogLocale(def),
  };
}

export function topMeta(root: string, def: QuizDefinition = OSHIKATSU_JA): PageMeta {
  return {
    title: t(def.ui.metaTitleTop, { site: def.title, tagline: def.tagline }),
    description: def.ui.metaDescTop,
    url: `${root}${quizPrefix(def)}`,
    image: `${root}${ogDir(def)}default.png`,
    type: 'website',
    lang: def.ui.htmlLang,
    siteName: def.title,
    locale: ogLocale(def),
  };
}

export function zukanMeta(root: string, def: QuizDefinition = OSHIKATSU_JA): PageMeta {
  return {
    ...topMeta(root, def),
    title: t(def.ui.metaTitleZukan, { site: def.title }),
    description: def.ui.metaDescZukan,
    url: `${root}${quizPrefix(def)}types/`,
  };
}

export function pairMeta(
  a: TypeDef,
  b: TypeDef,
  pair: { label: string; percent: number },
  root: string,
  def: QuizDefinition = OSHIKATSU_JA,
): PageMeta {
  return {
    ...topMeta(root, def),
    title: t(def.ui.metaTitlePair, { a: a.name, b: b.name, site: def.title }),
    description: t(def.ui.metaDescPair, { a: a.name, b: b.name, pct: pair.percent, label: pair.label }),
    url: `${root}${quizPrefix(def)}pair/${a.id}_${b.id}/`,
    image: `${root}${ogDir(def)}pair.png`,
    type: 'article',
    // 相性ページは内容が薄いので検索に出さない（sitemap にも入れない）
    robots: 'noindex,follow',
  };
}

export function renderTypeHtml(template: string, type: TypeDef, siteUrl: string, def: QuizDefinition = OSHIKATSU_JA): string {
  return renderHtml(template, typeMeta(type, siteUrl, def));
}

export function renderTopHtml(template: string, siteUrl: string, def: QuizDefinition = OSHIKATSU_JA): string {
  return renderHtml(template, topMeta(siteUrl, def));
}
