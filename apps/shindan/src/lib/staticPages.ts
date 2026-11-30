import type { QuizDefinition } from '../quizzes/types.ts';
import { QUIZZES } from '../quizzes/index.ts';
import { pairMeta, renderHtml, renderTopHtml, renderTypeHtml, zukanMeta } from './ogp.ts';
import { allPairs, pairOf } from './pair.ts';
import { LEGAL_PAGES } from '../data/legal.ts';
import { DEFAULT_SITE_URL, hasPlaceholders, siteConfigFrom, SITE_NAME } from '../data/site.ts';
import { OSHIKATSU_JA } from '../quizzes/oshikatsu/ja.ts';
import { topMeta } from './ogp.ts';
import { quizPrefix } from '../quizzes/index.ts';

/**
 * ビルド時に書き出す静的ファイル（dist/ からの相対パス → 内容）を作る。純粋関数。
 * root は SITE_URL + BASE（末尾スラッシュあり）。
 */
export function buildStaticPages(
  template: string,
  root: string,
  env: Record<string, string> = {},
  quizzes: QuizDefinition[] = QUIZZES,
) {
  const files: Record<string, string> = {};
  const warnings: string[] = [];
  for (const def of quizzes) {
    const prefix = quizPrefix(def);
    for (const type of def.types) files[`${prefix}t/${type.id}/index.html`] = renderTypeHtml(template, type, root, def);
    files[`${prefix}index.html`] = renderTopHtml(template, root, def);
    files[`${prefix}types/index.html`] = renderHtml(template, zukanMeta(root, def));
    const byId = Object.fromEntries(def.types.map((tp) => [tp.id, tp]));
    for (const [a, b] of allPairs(def)) {
      files[`${prefix}pair/${a}_${b}/index.html`] = renderHtml(template, pairMeta(byId[a], byId[b], pairOf(a, b, def), root, def));
    }
  }
  // 法務ページ（日本語のみ）
  for (const [page, m] of Object.entries(LEGAL_PAGES)) {
    files[`${page}/index.html`] = renderHtml(template, {
      ...topMeta(root, OSHIKATSU_JA),
      title: `${m.title}｜${SITE_NAME}`,
      description: m.description,
      url: `${root}${page}/`,
    });
  }
  // 本番ビルド（VITE_SITE_URL が既定値でない）で仮の文字が残っていたら警告
  const cfg = siteConfigFrom(env);
  if (!root.startsWith(DEFAULT_SITE_URL) && hasPlaceholders(cfg)) {
    warnings.push('運営者名またはお問い合わせ先が仮の文字のままです（VITE_OPERATOR_NAME / VITE_CONTACT_URL）。規約・ポリシーに「雛形です」と表示されます。');
  }
  return { files, warnings };
}
