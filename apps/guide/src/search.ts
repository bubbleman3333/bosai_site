/** 記事の絞りこみ（トップの一覧）。空白で区切った語をすべて含むものを残す。全角・半角と大文字・小文字の違いは無視する */
export function normalizeQuery(s: string): string {
  return s.normalize('NFKC').toLowerCase().replace(/\s+/g, ' ').trim();
}

export function matches(haystack: string, query: string): boolean {
  const q = normalizeQuery(query);
  if (!q) return true;
  const h = normalizeQuery(haystack);
  return q.split(' ').every((w) => h.includes(w));
}
