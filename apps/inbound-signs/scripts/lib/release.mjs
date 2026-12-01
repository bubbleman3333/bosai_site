// 公開前チェック（npm run check:release）の判定。純粋関数にしてテストする。
import { siteUrlOf } from './meta.mjs';

export const REQUIRED_DIST = ['robots.txt', 'manifest.webmanifest', 'og.png', 'sw.js', '_headers', 'index.html'];

/**
 * @param {{ env: Record<string,string|undefined>, distFiles: string[], legal: Record<string,string>, dicts: Record<string,{meta:{reviewed:boolean}}> }} input
 * @returns {{ errors: string[], warnings: string[] }}
 */
export function checkRelease({ env, distFiles, legal, dicts }) {
  const errors = [];
  const warnings = [];
  if (!siteUrlOf(env.VITE_SITE_URL)) errors.push('VITE_SITE_URL が https:// で始まる本番 URL になっていません。');
  for (const f of REQUIRED_DIST) if (!distFiles.includes(f)) errors.push(`dist/${f} がありません（npm run build を先に実行してください）。`);
  for (const [name, text] of Object.entries(legal)) {
    const n = (text.match(/【/g) || []).length;
    if (n > 0) errors.push(`法務ページ ${name} に未記入の箇所（【 】）が ${n} か所残っています。`);
  }
  if (!env.VITE_PREREGISTER_URL) warnings.push('VITE_PREREGISTER_URL が未設定です（事前登録は「受付フォームは準備中」と表示されます）。');
  const unreviewed = Object.entries(dicts).filter(([, d]) => !d.meta.reviewed).map(([l]) => l);
  if (unreviewed.length) warnings.push(`ネイティブ確認前の言語があります: ${unreviewed.join(', ')}`);
  return { errors, warnings };
}
