import { ELLIPSIS, fit, type TextBox, type TypesetResult } from './fit';
import type { Measurer } from './measure';
import { graphemes, normalizeText } from './normalize';
import { tokenize } from './tokenize';

export { Measurer } from './measure';
export { normalizeText, graphemes, graphemeLength } from './normalize';
export { tokenize, phraseBoundaries, type Token } from './tokenize';
export { breakLines } from './break';
export { fit, SAFETY, type TextBox, type TypesetResult } from './fit';
export * as kinsoku from './kinsoku';

/** テキストを枠に収める（正規化 → トークン化 → フィット → バランス） */
export function typeset(text: string, box: TextBox, measurer: Measurer): TypesetResult {
  const norm = normalizeText(text, { keepNewlines: true });
  const tokens = tokenize(norm, measurer);
  return fit(tokens, box, measurer);
}

/**
 * 1 行に収める（site / author / date / tag 用）。はみ出す場合は末尾を「…」にする。
 * 字形の無い文字は除去する。
 */
export function fitOneLine(text: string, measurer: Measurer, fontSize: number, maxWidth: number): string {
  const gs = graphemes(normalizeText(text)).filter((g) => g === ' ' || measurer.has(g));
  const maxEm = maxWidth / fontSize / 1.01;
  if (measurer.textEm(gs) <= maxEm) return gs.join('').trim();
  const ell = measurer.textEm([ELLIPSIS]);
  while (gs.length > 0 && measurer.textEm(gs) + ell > maxEm) gs.pop();
  return gs.join('').trimEnd() + ELLIPSIS;
}

/** 比較用: 禁則・文節・自動縮小なしで単純に文字数で折り返す（LP の _naive=1 用） */
export function naiveWrap(text: string, box: TextBox, measurer: Measurer): TypesetResult {
  const gs = graphemes(normalizeText(text)).filter((g) => g === ' ' || measurer.has(g));
  const fs = box.maxFontSize;
  const perLine = Math.max(1, Math.floor(box.width / fs));
  const lines: string[] = [];
  for (let i = 0; i < gs.length; i += perLine) lines.push(gs.slice(i, i + perLine).join(''));
  return { fontSize: fs, lines, widths: lines.map((l) => measurer.textEm(l) * fs), truncated: false, lineHeight: box.lineHeight };
}
