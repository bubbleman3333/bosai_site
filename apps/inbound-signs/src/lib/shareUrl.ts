import { URL_OK_MAX, URL_WARN_MAX } from '../config';
import { encodeMenu, type PartInfo } from './codec';
import type { Menu } from './menu';

export type UrlLengthClass = 'ok' | 'warn' | 'too-long';

export function classifyUrlLength(len: number): UrlLengthClass {
  if (len <= URL_OK_MAX) return 'ok';
  if (len <= URL_WARN_MAX) return 'warn';
  return 'too-long';
}

/** 閲覧ページの URL。フラグメントはサーバーに送られないので、内容は外部に出ない。 */
export function buildShareUrl(menu: Menu, baseUrl: string, part: PartInfo | null = null): string {
  const base = baseUrl.split('#')[0];
  return `${base}#m=${encodeMenu(menu, part)}`;
}
