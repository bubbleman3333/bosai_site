import type { Locale, QuizDefinition } from './types';
import { DEFAULT_LOCALE, DEFAULT_SLUG } from './paths';
import { OSHIKATSU_JA } from './oshikatsu/ja';

/**
 * ブラウザ側の診断一覧。最初の診断（日本語）だけ最初から読みこみ、ほかは必要になったときに読みこむ
 * （初回表示の転送量を減らすため）。src/quizzes/index.ts の QUIZZES と同じ組を登録する。
 */
export const QUIZ_LOADERS: { slug: string; locale: Locale; load: () => Promise<QuizDefinition> }[] = [
  { slug: 'oshikatsu', locale: 'ja', load: () => Promise.resolve(OSHIKATSU_JA) },
  { slug: 'oshikatsu', locale: 'en', load: () => import('./oshikatsu/en').then((m) => m.OSHIKATSU_EN) },
];

const loaded = new Map<string, QuizDefinition>([[`${DEFAULT_SLUG}:${DEFAULT_LOCALE}`, OSHIKATSU_JA]]);

export function hasQuiz(slug: string, locale: Locale): boolean {
  return QUIZ_LOADERS.some((q) => q.slug === slug && q.locale === locale);
}

/** 読みこみ済みなら同期で返す */
export function getLoadedQuiz(slug: string = DEFAULT_SLUG, locale: Locale = DEFAULT_LOCALE): QuizDefinition | undefined {
  return loaded.get(`${slug}:${locale}`);
}

export async function loadQuiz(slug: string, locale: Locale): Promise<QuizDefinition | undefined> {
  const k = `${slug}:${locale}`;
  if (loaded.has(k)) return loaded.get(k);
  const entry = QUIZ_LOADERS.find((q) => q.slug === slug && q.locale === locale);
  if (!entry) return undefined;
  const def = await entry.load();
  loaded.set(k, def);
  return def;
}

export function localesOf(slug: string): Locale[] {
  return QUIZ_LOADERS.filter((q) => q.slug === slug).map((q) => q.locale);
}
