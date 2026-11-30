import { localesOf } from '../quizzes/client';
import type { Locale } from '../quizzes/types';
import { useQuiz } from './QuizContext';

const LABEL: Record<Locale, string> = { ja: '日本語', en: 'English' };

/** 今のページの別の言語版のパス（法務ページは日本語のみなので英語はトップへ） */
export function switchLangPath(pathname: string, base: string, from: Locale, to: Locale): string {
  let rest = pathname.startsWith(base) ? pathname.slice(base.length) : '';
  if (from === 'en') rest = rest.replace(/^en\//, '');
  if (to !== 'en') return base + rest;
  if (/^(about|terms|privacy)\/?$/.test(rest)) return `${base}en/`;
  return `${base}en/${rest}`;
}

/** ヘッダーの「日本語 / English」 */
export function LangSwitch({ onNavigate }: { onNavigate: (path: string) => void }) {
  const { def, base } = useQuiz();
  const locales = localesOf(def.slug);
  if (locales.length < 2) return null;
  return (
    <nav class="lang-switch" aria-label="Language">
      {locales.map((l) => {
        const current = l === def.locale;
        const href = switchLangPath(location.pathname, base, def.locale, l) + location.search;
        return (
          <a
            key={l}
            href={href}
            hrefLang={l}
            lang={l}
            aria-current={current ? 'true' : undefined}
            onClick={(e) => {
              e.preventDefault();
              if (!current) onNavigate(href);
            }}
          >
            {LABEL[l]}
          </a>
        );
      })}
    </nav>
  );
}
