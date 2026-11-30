import type { ShindanType } from '../data/types';

import { SITE_CATCH, SITE_NAME } from '../data/site.ts';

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

interface Meta {
  title: string;
  description: string;
  url: string;
  image: string;
  type: 'website' | 'article';
}

function metaTags(m: Meta): string {
  const e = escapeHtml;
  return [
    `<title>${e(m.title)}</title>`,
    `<meta name="description" content="${e(m.description)}" />`,
    `<link rel="canonical" href="${e(m.url)}" />`,
    `<meta property="og:site_name" content="${e(SITE_NAME)}" />`,
    `<meta property="og:title" content="${e(m.title)}" />`,
    `<meta property="og:description" content="${e(m.description)}" />`,
    `<meta property="og:url" content="${e(m.url)}" />`,
    `<meta property="og:image" content="${e(m.image)}" />`,
    `<meta property="og:image:width" content="1200" />`,
    `<meta property="og:image:height" content="630" />`,
    `<meta property="og:type" content="${m.type}" />`,
    `<meta property="og:locale" content="ja_JP" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
    `<meta name="twitter:title" content="${e(m.title)}" />`,
    `<meta name="twitter:description" content="${e(m.description)}" />`,
    `<meta name="twitter:image" content="${e(m.image)}" />`,
  ].join('\n    ');
}

/** テンプレート内の既存 <title> を取り除き、目印コメントをメタタグに置き換える */
function inject(template: string, tags: string): string {
  const withoutTitle = template.replace(/<title>[\s\S]*?<\/title>\s*/i, '');
  if (!withoutTitle.includes(MARKER)) throw new Error('SHINDAN_META marker not found in template');
  return withoutTitle.replace(MARKER, tags);
}

/** root は SITE_URL + BASE の絶対 URL（末尾スラッシュあり）。例: https://example.com/ */
export function typeMeta(type: ShindanType, root: string): Meta {
  return {
    title: `${type.name}｜${SITE_NAME}`,
    description: `${type.catch}。あなたの推し方をいきものに例える 12 問の診断。`,
    url: `${root}t/${type.id}/`,
    image: `${root}og/${type.id}.png`,
    type: 'article',
  };
}

export function renderTypeHtml(template: string, type: ShindanType, siteUrl: string): string {
  return inject(template, metaTags(typeMeta(type, siteUrl)));
}

export function renderTopHtml(template: string, siteUrl: string): string {
  return inject(
    template,
    metaTags({
      title: `${SITE_NAME}｜${SITE_CATCH}`,
      description: '通う・叫ぶ・掘る・積む。あなたの推し活の成分を 12 問で診断して、全 12 種のいきものに例えます。約 1 分。',
      url: siteUrl,
      image: `${siteUrl}og/default.png`,
      type: 'website',
    }),
  );
}
