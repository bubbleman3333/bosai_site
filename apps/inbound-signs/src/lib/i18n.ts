import ja from '../i18n/ja.json';
import en from '../i18n/en.json';
import zhHans from '../i18n/zh-Hans.json';
import zhHant from '../i18n/zh-Hant.json';
import ko from '../i18n/ko.json';

export type Lang = 'ja' | 'en' | 'zh-Hans' | 'zh-Hant' | 'ko';
export type Section = 'categories' | 'signs' | 'allergens' | 'tags' | 'ui';

export interface DictMeta {
  lang: string;
  source: boolean;
  reviewStatus: 'source' | 'needs_native_review' | 'reviewed';
  reviewNote: string;
  reviewedKeys: string[];
}

export type Dict = { _meta: DictMeta } & Record<Section, Record<string, string>>;

export const DICTS: Record<Lang, Dict> = {
  ja: ja as Dict,
  en: en as Dict,
  'zh-Hans': zhHans as Dict,
  'zh-Hant': zhHant as Dict,
  ko: ko as Dict,
};

export const LANGS: Lang[] = ['ja', 'en', 'zh-Hans', 'zh-Hant', 'ko'];
export const FOREIGN_LANGS: Lang[] = ['en', 'zh-Hans', 'zh-Hant', 'ko'];

/** 言語切り替えボタンに出す自称表記 */
export const LANG_LABEL: Record<Lang, string> = {
  ja: '日本語',
  en: 'English',
  'zh-Hans': '简体中文',
  'zh-Hant': '繁體中文',
  ko: '한국어',
};

/** 作成画面で使う日本語の言語名 */
export const LANG_LABEL_JA: Record<Lang, string> = {
  ja: '日本語',
  en: '英語',
  'zh-Hans': '簡体字',
  'zh-Hant': '繁体字',
  ko: '韓国語',
};

/** html lang 属性用（CJK のフォント選択に効く） */
export const HTML_LANG: Record<Lang, string> = {
  ja: 'ja',
  en: 'en',
  'zh-Hans': 'zh-CN',
  'zh-Hant': 'zh-TW',
  ko: 'ko',
};

export function t(lang: Lang, section: Section, key: string, params: Record<string, string> = {}): string {
  const raw = DICTS[lang][section][key] ?? DICTS.ja[section][key] ?? key;
  return raw.replace(/\{(\w+)\}/g, (m, name: string) => (name in params && params[name] !== '' ? params[name] : m));
}

/** 「要ネイティブ確認」かどうか。reviewedKeys に入ったキーは確認済みとみなす。 */
export function needsReview(lang: Lang, section?: Section, key?: string): boolean {
  const meta = DICTS[lang]._meta;
  if (meta.reviewStatus !== 'needs_native_review') return false;
  if (section && key && meta.reviewedKeys.includes(`${section}.${key}`)) return false;
  return true;
}

export function isLang(v: unknown): v is Lang {
  return typeof v === 'string' && (LANGS as string[]).includes(v);
}

/** ブラウザの言語設定から閲覧ページの初期言語を推定する */
export function guessLang(navLangs: readonly string[]): Lang {
  for (const raw of navLangs) {
    const l = raw.toLowerCase();
    if (l.startsWith('ja')) return 'ja';
    if (l.startsWith('ko')) return 'ko';
    if (l === 'zh-tw' || l === 'zh-hk' || l === 'zh-mo' || l.startsWith('zh-hant')) return 'zh-Hant';
    if (l.startsWith('zh')) return 'zh-Hans';
    if (l.startsWith('en')) return 'en';
  }
  return 'en';
}
