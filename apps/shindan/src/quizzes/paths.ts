import type { Locale, QuizDefinition } from './types.ts';

/** 最初の診断。URL に /q/<slug>/ を付けない */
export const DEFAULT_SLUG = 'oshikatsu';
export const DEFAULT_LOCALE: Locale = 'ja';

/** ベースからの相対パスの頭。例: "" / "en/" / "q/foo/" / "en/q/foo/" */
export function quizPrefix(def: Pick<QuizDefinition, 'slug' | 'locale'>): string {
  return `${def.locale === DEFAULT_LOCALE ? '' : `${def.locale}/`}${def.slug === DEFAULT_SLUG ? '' : `q/${def.slug}/`}`;
}

/** OGP 画像のディレクトリ（public/ からの相対）。例: "og/" / "og/en/" / "og/q/foo/" */
export function ogDir(def: Pick<QuizDefinition, 'slug' | 'locale'>): string {
  return `og/${quizPrefix(def)}`;
}
