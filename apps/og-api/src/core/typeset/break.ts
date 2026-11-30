import { isLineEndForbidden, isLineStartForbidden } from './kinsoku';
import type { Measurer } from './measure';
import type { Token } from './tokenize';

const DIGITISH = /^[0-9０-９,，.．]$/;

export interface Line {
  tokens: Token[];
  /** 表示文字列（先頭・末尾の空白なし） */
  text: string;
  /** 幅（em、末尾空白を除く） */
  width: number;
}

/** 行の比率がこれ未満になるなら文節境界まで戻さない（§6.4） */
export const MIN_BACKTRACK_RATIO = 0.6;

export function makeLine(tokens: Token[]): Line {
  let s = 0;
  let e = tokens.length;
  while (s < e && tokens[s].space) s++;
  while (e > s && tokens[e - 1].space) e--;
  const t = tokens.slice(s, e);
  return { tokens: t, text: t.map((x) => x.text).join(''), width: t.reduce((a, x) => a + x.width, 0) };
}

/**
 * 枠幅を超えるトークンを書記素単位に分割する（URL など）。
 * 分割後も禁則は守る（行頭禁則は前に、行末禁則は後ろに結合）。
 */
function splitWide(tokens: Token[], maxEm: number, measurer?: Measurer): Token[] {
  const out: Token[] = [];
  for (const t of tokens) {
    if (t.space || t.width <= maxEm || t.gs.length <= 1) {
      out.push(t);
      continue;
    }
    const groups: string[][] = [];
    for (const g of t.gs) {
      const last = groups[groups.length - 1];
      const prev = last?.[last.length - 1];
      // 禁則を守り、数字の連なり（桁区切り・小数点を含む）も切らない
      const digits = prev !== undefined && DIGITISH.test(prev) && DIGITISH.test(g);
      if (last && (isLineStartForbidden(g) || isLineEndForbidden(prev!) || digits)) last.push(g);
      else groups.push([g]);
    }
    // 禁則や数字の連結でもなお枠幅を超えるまとまりは、やむを得ず書記素単位に割る（はみ出しより優先）
    const fitted: string[][] = [];
    for (const gs of groups) {
      const w = measurer ? measurer.textEm(gs) : (t.width * gs.length) / t.gs.length;
      if (w > maxEm && gs.length > 1) for (const g of gs) fitted.push([g]);
      else fitted.push(gs);
    }
    fitted.forEach((gs, i) => {
      const width = measurer ? measurer.textEm(gs) : (t.width * gs.length) / t.gs.length;
      out.push({ gs, text: gs.join(''), width, brk: i === 0 ? t.brk : 'low', space: false });
    });
  }
  return out;
}

function sumWidth(tokens: Token[], s: number, e: number): number {
  let w = 0;
  let end = e;
  while (end > s && tokens[end - 1].space) end--;
  for (let i = s; i < end; i++) w += tokens[i].width;
  return w;
}

/**
 * 1 つのフォントサイズでの行分割（貪欲法）。maxEm は em 単位の枠幅。
 * 入らなくなったら直近の文節境界まで戻して改行する。ただし戻すと行が枠幅の 60% 未満になる場合は戻さない。
 */
export function breakLines(input: Token[], maxEm: number, measurer?: Measurer): Line[] {
  const toks = splitWide(input, maxEm, measurer);
  const n = toks.length;
  const lines: Line[] = [];
  let i = 0;
  while (i < n) {
    while (i < n && toks[i].space) i++;
    if (i >= n) break;
    const start = i;
    let end = i;
    let w = 0;
    while (end < n) {
      const t = toks[end];
      if (end > start && t.brk === 'force') break;
      if (end > start && !t.space && w + t.width > maxEm) break;
      w += t.width;
      end++;
    }
    if (end >= n || toks[end].brk === 'force') {
      lines.push(makeLine(toks.slice(start, end)));
      i = end;
      continue;
    }
    let b = end;
    if (toks[end].brk !== 'high' && !toks[end].space) {
      for (let j = end - 1; j > start; j--) {
        if (toks[j].brk === 'high' || toks[j].space) {
          if (sumWidth(toks, start, j) >= MIN_BACKTRACK_RATIO * maxEm) b = j;
          break;
        }
      }
    }
    lines.push(makeLine(toks.slice(start, b)));
    i = b;
  }
  return lines;
}
