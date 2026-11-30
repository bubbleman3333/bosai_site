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
/** 文節内（low）の位置で改行している行があるか（PLAN-phase2 §A） */
export function hasLowBreak(lines: Line[]): boolean {
  return lines.some((l, i) => i > 0 && l.tokens[0]?.brk === 'low');
}

/** low 改行を避けるために追加で試す段数（2px × 2 = 4px まで） */
export const LOW_BREAK_EXTRA_STEPS = 2;

export function fit(tokens: Token[], box: TextBox, measurer: Measurer): TypesetResult {
  if (tokens.length === 0) return result([], box.maxFontSize, box);
  const doBalance = box.balance ?? true;
  let fallback: TypesetResult | null = null;

  /** 1 つのサイズで試す。収まらなければ null。孤立行を直せなければ orphan=true */
  // 最も幅のあるトークン（分割禁止区間）。最小サイズなら収まるのに、このサイズでは収まらない場合は
  // 文字単位に割るより小さいサイズを選ぶ
  const widest = tokens.reduce((a, t) => (t.space ? a : Math.max(a, t.width)), 0);
  const fitsAtMin = widest <= box.width / (box.minFontSize * SAFETY);
  const attempt = (fs: number): { lines: Line[]; orphan: boolean } | null => {
    const maxEm = box.width / (fs * SAFETY);
    if (fitsAtMin && widest > maxEm) return null;
    let lines = breakLines(tokens, maxEm, measurer);
    const limit = linesLimit(box, fs);
    if (limit < 1 || lines.length > limit) return null;
    if (doBalance && lines.length > 1) lines = balanceLines(tokens, maxEm, lines.length, measurer);
    if (!isOrphan(lines)) return { lines, orphan: false };
    const fixed = fixOrphan(lines, maxEm);
    if (fixed) return { lines: fixed, orphan: false };
    // 明示改行で生じた短い行は許容
    if (lines[lines.length - 1].tokens[0]?.brk === 'force') return { lines, orphan: false };
    return { lines, orphan: true };
  };

  const sizes = fontSizes(box);
  for (let i = 0; i < sizes.length; i++) {
    const a = attempt(sizes[i]);
    if (!a) continue;
    if (a.orphan) {
      fallback ??= result(a.lines, sizes[i], box);
      continue;
    }
    // 文節の途中で改行しているなら、少しだけ小さいサイズで文節境界だけで収まらないか試す
    if (hasLowBreak(a.lines)) {
      for (let k = 1; k <= LOW_BREAK_EXTRA_STEPS && i + k < sizes.length; k++) {
        const b = attempt(sizes[i + k]);
        if (b && !b.orphan && !hasLowBreak(b.lines)) return result(b.lines, sizes[i + k], box);
      }
    }
    return result(a.lines, sizes[i], box);
  }
  if (fallback) return fallback;

  // 収まらない: minFontSize で切り詰める（分割禁止区間の途中では切らない＝トークン単位で落とす）
  const fs = box.minFontSize;
  const maxEm = box.width / (fs * SAFETY);
  const all = breakLines(tokens, maxEm, measurer);
  const limit = Math.max(1, linesLimit(box, fs));
  const kept = all.slice(0, limit);
  const last = kept[kept.length - 1];
  const ell = measurer.textEm([ELLIPSIS]);
  const toks = [...last.tokens];
  const width = () => toks.reduce((a, t) => a + t.width, 0);
  const endsBad = () => {
    const g = toks[toks.length - 1].gs[toks[toks.length - 1].gs.length - 1];
    return g === ' ' || isLineEndForbidden(g);
  };
  while (toks.length > 0 && (width() + ell > maxEm || endsBad())) toks.pop();
  let text: string;
  let w: number;
  if (toks.length > 0) {
    text = toks.map((t) => t.text).join('').trimEnd() + ELLIPSIS;
    w = width() + ell;
  } else {
    // 1 トークンが行を占める場合だけ書記素単位で切る
    const gs = last.tokens.flatMap((t) => t.gs);
    while (gs.length > 0 && (measurer.textEm(gs) + ell > maxEm || gs[gs.length - 1] === ' ' || isLineEndForbidden(gs[gs.length - 1]))) gs.pop();
    text = gs.join('').trimEnd() + ELLIPSIS;
    w = measurer.textEm(gs) + ell;
  }
  kept[kept.length - 1] = { tokens: last.tokens, text, width: w };
  return result(kept, fs, box, true);
}
