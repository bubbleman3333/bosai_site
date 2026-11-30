import { ELEMENT_KEYS, ELEMENTS, type ElementKey } from '../data/elements';
import type { ShindanType } from '../data/types';
import { normalizeBase } from './route';

import { HASHTAG } from '../data/site';

export { HASHTAG };

/** 公開ルート（SITE_URL + BASE）。例: https://example.com/shindan/ */
export function siteRoot(siteUrl: string, base = '/'): string {
  return siteUrl.replace(/\/+$/, '') + normalizeBase(base);
}

/** シェアする URL。?me=1 は付けない。 */
export function typeUrl(siteUrl: string, base: string, id: string): string {
  return `${siteRoot(siteUrl, base)}t/${id}/`;
}

export function percentText(percents: Record<ElementKey, number>): string {
  return ELEMENT_KEYS.map((k) => `${ELEMENTS[k].name}${percents[k]}%`).join('・');
}

export function shareText(type: ShindanType, percents?: Record<ElementKey, number> | null): string {
  if (percents) return `わたしの推し活タイプは【${type.name}】でした！ ${percentText(percents)}`;
  return `【${type.name}】ってこんな人。あなたはどのいきもの？`;
}

export function xShareUrl(text: string, url: string, hashtags = HASHTAG): string {
  return (
    'https://twitter.com/intent/tweet' +
    `?text=${encodeURIComponent(text)}` +
    `&url=${encodeURIComponent(url)}` +
    `&hashtags=${encodeURIComponent(hashtags)}`
  );
}

export function lineShareUrl(url: string): string {
  return `https://social-plugins.line.me/lineit/share?url=${encodeURIComponent(url)}`;
}
