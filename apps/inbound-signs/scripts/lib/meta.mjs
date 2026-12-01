// index.html に差し込むメタタグ（ビルド時）。純粋関数にして Vitest でテストする。

export function esc(s) {
  return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

/** https: の絶対 URL だけを受け付け、末尾スラッシュを補う（src/lib/siteUrl.ts と同じ規則） */
export function siteUrlOf(raw) {
  if (!raw || !String(raw).trim()) return null;
  try {
    const u = new URL(String(raw).trim());
    if (u.protocol !== 'https:' || u.search || u.hash) return null;
    return u.origin + (u.pathname.endsWith('/') ? u.pathname : `${u.pathname}/`);
  } catch {
    return null;
  }
}

export function allowIndexing(env) {
  return env.VITE_ALLOW_INDEXING === 'true' && siteUrlOf(env.VITE_SITE_URL) !== null;
}

/** <head> に入れるタグ（title・description は index.html 側の固定値に任せず、ここで一元化する） */
export function headTags(env, { title, description, themeColor, jsonLd }) {
  const site = siteUrlOf(env.VITE_SITE_URL);
  const tags = [
    `<title>${esc(title)}</title>`,
    `<meta name="description" content="${esc(description)}" />`,
    `<meta name="theme-color" content="${esc(themeColor)}" />`,
    `<meta name="robots" content="${allowIndexing(env) ? 'index, follow' : 'noindex, nofollow'}" />`,
    `<meta property="og:title" content="${esc(title)}" />`,
    `<meta property="og:description" content="${esc(description)}" />`,
    `<meta property="og:type" content="website" />`,
    `<meta property="og:locale" content="ja_JP" />`,
    `<meta name="twitter:card" content="summary_large_image" />`,
  ];
  if (site) {
    tags.push(
      `<link rel="canonical" href="${esc(site)}" />`,
      `<meta property="og:url" content="${esc(site)}" />`,
      `<meta property="og:image" content="${esc(site)}og.png" />`,
      `<meta name="twitter:image" content="${esc(site)}og.png" />`,
    );
  }
  // 構造化データ（</script> で閉じられないよう < をエスケープ）
  for (const ld of jsonLd ?? []) tags.push(`<script type="application/ld+json">${JSON.stringify(ld).replace(/</g, '\\u003c')}</script>`);
  return tags.join('\n    ');
}
