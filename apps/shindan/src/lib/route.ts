export type LegalPage = 'about' | 'terms' | 'privacy';

/**
 * 画面。lang（'en'）・quiz（2 本目以降の slug）は既定以外のときだけ付く。
 * id の実在チェックは呼び出し側で行う。
 */
export type Route = (
  | { name: 'top' }
  | { name: 'type'; id: string }
  | { name: 'types' }
  | { name: 'pair'; a: string; b: string }
  | { name: 'legal'; page: LegalPage }
  | { name: 'notfound' }
) & { lang?: 'en'; quiz?: string };

/** ベースパスを "/" か "/xxx/" の形にそろえる */
export function normalizeBase(base: string): string {
  let b = base || '/';
  if (!b.startsWith('/')) b = '/' + b;
  if (!b.endsWith('/')) b += '/';
  return b;
}

const ID = '[a-z0-9]+-[a-z0-9]+';

/** pathname を画面に変換する */
export function parseRoute(pathname: string, base = '/'): Route {
  const b = normalizeBase(base);
  let p = pathname || '/';
  p = p.replace(/(^|\/)index\.html$/, '$1');
  if (!p.endsWith('/')) p += '/';
  if (!p.startsWith(b)) return { name: 'notfound' };
  let rest = p.slice(b.length); // 例: "" / "t/go-say/" / "en/types/"

  const extra: { lang?: 'en'; quiz?: string } = {};
  if (rest.startsWith('en/')) {
    extra.lang = 'en';
    rest = rest.slice(3);
  }
  const q = /^q\/([a-z0-9-]+)\//.exec(rest);
  if (q) {
    extra.quiz = q[1];
    rest = rest.slice(q[0].length);
  }

  let m: RegExpExecArray | null;
  if (rest === '') return { name: 'top', ...extra };
  if ((m = new RegExp(`^t/(${ID})/$`).exec(rest))) return { name: 'type', id: m[1], ...extra };
  if (rest === 'types/') return { name: 'types', ...extra };
  if ((m = new RegExp(`^pair/(${ID})_(${ID})/$`).exec(rest))) return { name: 'pair', a: m[1], b: m[2], ...extra };
  if (!extra.lang && !extra.quiz && (m = /^(about|terms|privacy)\/$/.exec(rest))) {
    return { name: 'legal', page: m[1] as LegalPage };
  }
  return { name: 'notfound', ...extra };
}

export function typePath(id: string, base = '/'): string {
  return `${normalizeBase(base)}t/${id}/`;
}

export function topPath(base = '/'): string {
  return normalizeBase(base);
}
