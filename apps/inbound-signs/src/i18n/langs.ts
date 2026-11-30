export const LANGS = ['ja', 'en', 'zh-Hans', 'zh-Hant', 'ko'] as const;
export type Lang = (typeof LANGS)[number];
export const FOREIGN_LANGS: Lang[] = ['en', 'zh-Hans', 'zh-Hant', 'ko'];

/** 作成画面（日本語 UI）で使う言語名 */
export const LANG_LABEL_JA: Record<Lang, string> = {
  ja: '日本語',
  en: '英語',
  'zh-Hans': '簡体字',
  'zh-Hant': '繁体字',
  ko: '韓国語',
};

export function isLang(v: unknown): v is Lang {
  return typeof v === 'string' && (LANGS as readonly string[]).includes(v);
}

/** navigator.languages から閲覧ページの初期言語を決める。該当なしは en。 */
export function pickLang(navLangs: readonly string[]): Lang {
  for (const raw of navLangs) {
    const l = raw.toLowerCase();
    if (l.startsWith('ja')) return 'ja';
    if (l.startsWith('ko')) return 'ko';
    if (l.startsWith('zh')) {
      if (l === 'zh-tw' || l === 'zh-hk' || l === 'zh-mo' || l.startsWith('zh-hant')) return 'zh-Hant';
      return 'zh-Hans';
    }
    if (l.startsWith('en')) return 'en';
  }
  return 'en';
}
