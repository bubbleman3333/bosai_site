import type { Locale, QuizDefinition } from './types.ts';
import { DEFAULT_LOCALE, DEFAULT_SLUG } from './paths.ts';
import { OSHIKATSU_JA } from './oshikatsu/ja.ts';
import { OSHIKATSU_EN } from './oshikatsu/en.ts';

export { DEFAULT_LOCALE, DEFAULT_SLUG, ogDir, quizPrefix } from './paths.ts';

/**
 * 登録されている診断（slug × 言語）。ビルド時の静的ページ・sitemap・OGP 生成とテストはこの一覧から回る。
 * ブラウザ側は src/quizzes/client.ts の一覧から必要な定義だけを読みこむ（両方に登録する。テストで一致を確認）。
 */
export const QUIZZES: QuizDefinition[] = [OSHIKATSU_JA, OSHIKATSU_EN];

export function getQuiz(slug: string = DEFAULT_SLUG, locale: Locale = DEFAULT_LOCALE): QuizDefinition | undefined {
  return QUIZZES.find((q) => q.slug === slug && q.locale === locale);
}

export function localesOf(slug: string): Locale[] {
  return QUIZZES.filter((q) => q.slug === slug).map((q) => q.locale);
}
