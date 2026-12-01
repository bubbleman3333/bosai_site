/** 本番 URL（VITE_SITE_URL）を検証する。https: の絶対 URL だけを受け付け、末尾スラッシュを補う。不正なら null */
export function parseSiteUrl(raw: string | undefined): string | null {
  if (!raw || !raw.trim()) return null;
  try {
    const u = new URL(raw.trim());
    if (u.protocol !== 'https:') return null; // http: は本番値として受け付けない
    if (u.search || u.hash) return null;
    return u.origin + (u.pathname.endsWith('/') ? u.pathname : `${u.pathname}/`);
  } catch {
    return null;
  }
}

/**
 * QR に入れる閲覧ページのベース URL。
 * VITE_SITE_URL があればそれ（プレビュー用ドメインで作った QR が本番で読めなくなるのを防ぐ）、なければ今のページ。
 */
export function resolveBaseUrl(env: { VITE_SITE_URL?: string }, loc: { origin: string; pathname: string }): string {
  return parseSiteUrl(env.VITE_SITE_URL) ?? loc.origin + loc.pathname;
}
