import ja from './ja.json';
import en from './en.json';
import zhHans from './zh-Hans.json';
import zhHant from './zh-Hant.json';
import ko from './ko.json';
import th from './th.json';
import vi from './vi.json';
import type { Lang } from './langs';

export type Dict = typeof ja;
export interface SignText {
  title: string;
  body?: string;
}

export const dict: Record<Lang, Dict> = {
  ja,
  en: en as Dict,
  'zh-Hans': zhHans as Dict,
  'zh-Hant': zhHant as Dict,
  ko: ko as Dict,
  th: th as Dict,
  vi: vi as Dict,
};

export function signText(lang: Lang, id: string): SignText {
  return (dict[lang].signs as Record<string, SignText>)[id];
}

export function allergenName(lang: Lang, id: string): string {
  return (dict[lang].allergens as Record<string, string>)[id] ?? id;
}

export function pictogramName(lang: Lang, id: string): string {
  return (dict[lang].pictograms as Record<string, string>)[id] ?? id;
}

export * from './langs';
