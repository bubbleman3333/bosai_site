import { breakLines, makeLine, type Line } from './break';
import type { Measurer } from './measure';
import type { Token } from './tokenize';
import { graphemes } from './normalize';

/**
 * 行数を変えずに最長行の幅を最小化する（text-wrap: balance 相当）。
 * 目標幅を二分探索し、その幅で breakLines した結果が lineCount 行以内に収まる最小幅を採用する。
 */
export function balanceLines(tokens: Token[], maxEm: number, lineCount: number, measurer?: Measurer): Line[] {
  const base = breakLines(tokens, maxEm, measurer);
  if (base.length <= 1 || lineCount <= 1) return base;
  // 目標幅は最も幅のあるトークンを下回らない（下回ると分割禁止区間が文字単位に割れる）
  const widest = tokens.reduce((a, t) => (t.space ? a : Math.max(a, t.width)), 0);
  if (widest > maxEm) return base;
  let lo = widest;
  let hi = maxEm;
  for (let k = 0; k < 16; k++) {
    const mid = (lo + hi) / 2;
    const r = breakLines(tokens, mid, measurer);
    if (r.length <= lineCount && r.every((l) => l.width <= maxEm)) hi = mid;
    else lo = mid;
  }
  const best = breakLines(tokens, hi, measurer);
  if (best.length > lineCount || best.some((l) => l.width > maxEm)) return base;
  return best;
}

/** 孤立行とみなす最終行の文字数 */
export const ORPHAN_MAX = 3;

export function isOrphan(lines: Line[]): boolean {
  if (lines.length < 2) return false;
  const last = lines[lines.length - 1];
  return graphemes(last.text).length <= ORPHAN_MAX;
}

/**
 * 最終行が 3 文字以下なら前の行から文節 1 つを送る。送れなければ null。
 */
export function fixOrphan(lines: Line[], maxEm: number): Line[] | null {
  if (!isOrphan(lines)) return lines;
  const prev = lines[lines.length - 2];
  const last = lines[lines.length - 1];
  if (last.tokens[0]?.brk === 'force') return null; // 明示改行による短い行はそのまま（呼び出し側で許容）
  const pt = prev.tokens;
  const candidates: number[] = [];
  for (let j = pt.length - 1; j > 0; j--) if (pt[j].brk === 'high' || pt[j].space) candidates.push(j);
  for (let j = pt.length - 1; j > 0; j--) if (pt[j].brk === 'low') candidates.push(j);
  for (const j of candidates) {
    const newPrev = makeLine(pt.slice(0, j));
    const newLast = makeLine([...pt.slice(j), ...last.tokens]);
    if (newPrev.tokens.length === 0) continue;
    if (newLast.width > maxEm) continue;
    if (graphemes(newPrev.text).length <= ORPHAN_MAX) continue;
    return [...lines.slice(0, -2), newPrev, newLast];
  }
  return null;
}
