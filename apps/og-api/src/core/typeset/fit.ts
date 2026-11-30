import { balanceLines, fixOrphan, isOrphan } from './balance';
import { breakLines, type Line } from './break';
import { isLineEndForbidden } from './kinsoku';
import type { Measurer } from './measure';
import type { Token } from './tokenize';

export interface TextBox {
  /** 枠幅（px） */
  width: number;
  /** 枠高（px） */
  height: number;
  maxFontSize: number;
  minFontSize: number;
  maxLines: number;
  lineHeight: number;
  /** フォントサイズの刻み（既定 2px） */
  step?: number;
  /** 行のバランス調整（既定 true） */
  balance?: boolean;
}

export interface TypesetResult {
  fontSize: number;
  lines: string[];
  /** 各行の計測幅（px） */
  widths: number[];
  truncated: boolean;
  lineHeight: number;
}

/** 計測と描画の誤差吸収のための安全マージン */
export const SAFETY = 1.01;

export const ELLIPSIS = '…';

export function fontSizes(box: TextBox): number[] {
  const step = box.step ?? 2;
  const out: number[] = [];
  for (let fs = box.maxFontSize; fs >= box.minFontSize; fs -= step) out.push(fs);
  if (out[out.length - 1] !== box.minFontSize) out.push(box.minFontSize);
  return out;
}

function linesLimit(box: TextBox, fs: number): number {
  return Math.min(box.maxLines, Math.floor(box.height / (fs * box.lineHeight) + 1e-9));
}

function result(lines: Line[], fs: number, box: TextBox, truncated = false): TypesetResult {
  return {
    fontSize: fs,
    lines: lines.map((l) => l.text),
    widths: lines.map((l) => +(l.width * fs).toFixed(2)),
    truncated,
    lineHeight: box.lineHeight,
  };
}

/**
 * maxFontSize から minFontSize まで下げながら、行数・幅・高さの条件をすべて満たす最大サイズを採用する。
 * 収まらない場合は minFontSize で切り、最終行末を「…」にする。
 */
export function fit(tokens: Token[], box: TextBox, measurer: Measurer): TypesetResult {
  if (tokens.length === 0) return result([], box.maxFontSize, box);
  const doBalance = box.balance ?? true;
  let fallback: TypesetResult | null = null;

  for (const fs of fontSizes(box)) {
    const maxEm = box.width / (fs * SAFETY);
    let lines = breakLines(tokens, maxEm, measurer);
    const limit = linesLimit(box, fs);
    if (limit < 1 || lines.length > limit) continue;
    if (doBalance && lines.length > 1) lines = balanceLines(tokens, maxEm, lines.length, measurer);
    if (!isOrphan(lines)) return result(lines, fs, box);
    const fixed = fixOrphan(lines, maxEm);
    if (fixed) return result(fixed, fs, box);
    // 明示改行で生じた短い行は許容
    if (lines[lines.length - 1].tokens[0]?.brk === 'force') return result(lines, fs, box);
    fallback ??= result(lines, fs, box);
  }
  if (fallback) return fallback;

  // 収まらない: minFontSize で切り詰める
  const fs = box.minFontSize;
  const maxEm = box.width / (fs * SAFETY);
  const all = breakLines(tokens, maxEm, measurer);
  const limit = Math.max(1, linesLimit(box, fs));
  const kept = all.slice(0, limit);
  const last = kept[kept.length - 1];
  const gs = last.tokens.flatMap((t) => t.gs);
  const ell = measurer.textEm([ELLIPSIS]);
  const widthOf = (list: string[]) => measurer.textEm(list);
  while (gs.length > 0 && (widthOf(gs) + ell > maxEm || gs[gs.length - 1] === ' ' || isLineEndForbidden(gs[gs.length - 1]))) {
    gs.pop();
  }
  const text = gs.join('').trimEnd() + ELLIPSIS;
  kept[kept.length - 1] = { tokens: last.tokens, text, width: widthOf(gs) + ell };
  return result(kept, fs, box, true);
}
