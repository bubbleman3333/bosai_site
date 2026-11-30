import type { Locale, QuizDefinition } from './types.ts';
import { OSHIKATSU_JA } from './oshikatsu/ja.ts';

/** 登録されている診断（slug × 言語）。ビルド時の静的ページ・sitemap・OGP 生成はこの一覧から回る */
export const QUIZZES: QuizDefinition[] = [OSHIKATSU_JA];

/** 最初の診断。URL に /q/<slug>/ を付けない */
export const DEFAULT_SLUG = 'oshikatsu';
export const DEFAULT_LOCALE: Locale = 'ja';

export function getQuiz(slug: string = DEFAULT_SLUG, locale: Locale = DEFAULT_LOCALE): QuizDefinition | undefined {
  return QUIZZES.find((q) => q.slug === slug && q.locale === locale);
}

export function localesOf(slug: string): Locale[] {
  return QUIZZES.filter((q) => q.slug === slug).map((q) => q.locale);
}

/** ベースからの相対パスの頭。例: "" / "en/" / "q/foo/" / "en/q/foo/" */
export function quizPrefix(def: Pick<QuizDefinition, 'slug' | 'locale'>): string {
  return `${def.locale === DEFAULT_LOCALE ? '' : `${def.locale}/`}${def.slug === DEFAULT_SLUG ? '' : `q/${def.slug}/`}`;
}

/** OGP 画像のディレクトリ（public/ からの相対）。例: "og/" / "og/en/" / "og/q/foo/" */
export function ogDir(def: Pick<QuizDefinition, 'slug' | 'locale'>): string {
  return `og/${quizPrefix(def)}`;
}
