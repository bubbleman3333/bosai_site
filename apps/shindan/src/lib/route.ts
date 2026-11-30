export type Route = { name: 'top' } | { name: 'type'; id: string } | { name: 'notfound' };

/** ベースパスを "/" か "/xxx/" の形にそろえる */
export function normalizeBase(base: string): string {
  let b = base || '/';
  if (!b.startsWith('/')) b = '/' + b;
  if (!b.endsWith('/')) b += '/';
  return b;
}

/** pathname を画面に変換する。id の実在チェックは呼び出し側（getType）で行う。 */
export function parseRoute(pathname: string, base = '/'): Route {
  const b = normalizeBase(base);
  let p = pathname || '/';
  if (!p.endsWith('/')) p += '/';
  if (!p.startsWith(b)) return { name: 'notfound' };
  const rest = p.slice(b.length); // 例: "" / "t/go-say/" / "index.html/"
  if (rest === '' || rest === 'index.html/') return { name: 'top' };
  const m = /^t\/([a-z]+-[a-z]+)\/(?:index\.html\/)?$/.exec(rest);
  if (m) return { name: 'type', id: m[1] };
  return { name: 'notfound' };
}

export function typePath(id: string, base = '/'): string {
  return `${normalizeBase(base)}t/${id}/`;
}

export function topPath(base = '/'): string {
  return normalizeBase(base);
}
