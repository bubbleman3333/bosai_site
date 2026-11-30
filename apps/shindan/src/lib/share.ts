import { HASHTAG } from '../data/site.ts';
import { OSHIKATSU_JA } from '../quizzes/oshikatsu/ja.ts';
import { quizPrefix } from '../quizzes/index.ts';
import type { QuizDefinition, TypeDef } from '../quizzes/types.ts';
import { normalizeBase } from './route.ts';
import { t } from './i18n.ts';

export { HASHTAG };

/** 公開ルート（SITE_URL + BASE）。例: https://example.com/shindan/ */
export function siteRoot(siteUrl: string, base = '/'): string {
  return siteUrl.replace(/\/+$/, '') + normalizeBase(base);
}

/** シェアする URL。?me=1 は付けない。def を渡すと言語・診断の頭が付く */
export function typeUrl(siteUrl: string, base: string, id: string, def?: QuizDefinition): string {
  return `${siteRoot(siteUrl, base)}${def ? quizPrefix(def) : ''}t/${id}/`;
}

export function percentText(percents: Record<string, number>, def: QuizDefinition = OSHIKATSU_JA): string {
  return def.elements.map((e) => t(def.ui.percentItem, { name: e.name, pct: percents[e.key] ?? 0 })).join(def.ui.percentJoin);
}

export function shareText(type: TypeDef, percents?: Record<string, number> | null, def: QuizDefinition = OSHIKATSU_JA): string {
  if (percents) return t(def.ui.shareMe, { name: type.name, percents: percentText(percents, def) });
  return t(def.ui.shareVisitor, { name: type.name });
}

export function xShareUrl(text: string, url: string, hashtags: string = HASHTAG): string {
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
