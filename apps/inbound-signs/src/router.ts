import { isLang, type Lang } from './i18n/langs';

export type EditorTab = 'signs' | 'menu' | 'shop';

export type Route =
  | { type: 'editor'; tab: EditorTab }
  | { type: 'viewer'; payload: string; lang: Lang | null };

/**
 * location.hash を解釈する。
 * `#m=<payload>[&l=<lang>]` は閲覧ページ、`#/menu` はメニュータブ、それ以外は掲示物タブ。
 * payload には `+` が含まれうるので URLSearchParams は使わない（空白に化けるため）。
 */
export function parseHash(hash: string): Route {
  const h = hash.replace(/^#/, '');
  if (h.startsWith('m=')) {
    const parts = h.split('&');
    const payload = parts[0].slice(2);
    let lang: Lang | null = null;
    for (const p of parts.slice(1)) {
      if (p.startsWith('l=')) {
        const v = decodeURIComponent(p.slice(2));
        if (isLang(v)) lang = v;
      }
    }
    return { type: 'viewer', payload, lang };
  }
  if (h === '/menu') return { type: 'editor', tab: 'menu' };
  if (h === '/shop') return { type: 'editor', tab: 'shop' };
  return { type: 'editor', tab: 'signs' };
}
