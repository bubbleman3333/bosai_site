import type { QuizDefinition } from '../quizzes/types.ts';
import { QUIZZES } from '../quizzes/index.ts';
import { pairMeta, renderHtml, renderTopHtml, renderTypeHtml, zukanMeta } from './ogp.ts';
import { allPairs, pairOf } from './pair.ts';
import { quizPrefix } from '../quizzes/index.ts';

/**
 * ビルド時に書き出す静的ファイル（dist/ からの相対パス → 内容）を作る。純粋関数。
 * root は SITE_URL + BASE（末尾スラッシュあり）。
 */
export function buildStaticPages(
  template: string,
  root: string,
  _env: Record<string, string> = {},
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
  return { files, warnings };
}
