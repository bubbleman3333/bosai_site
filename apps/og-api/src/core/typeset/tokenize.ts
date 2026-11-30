import { loadDefaultJapaneseParser } from 'budoux';
import {
  ALNUM_RUN,
  CURRENCY,
  KATAKANA,
  NO_SPLIT_REPEAT,
  NUMBER_SUFFIX,
  isLineEndForbidden,
  isLineStartForbidden,
  noBreakSpans,
} from './kinsoku';
import type { Measurer } from './measure';
import { graphemes } from './normalize';

/**
 * 改行の種類（トークンの「直前」で改行できるか）。
 * - high: 文節境界・空白（望ましい改行位置）
 * - low: 文節内の文字境界（可能だが避けたい）
 * - force: 明示改行
 */
export type Break = 'high' | 'low' | 'force';

export interface Token {
  /** 書記素の列（この中では改行しない） */
  gs: string[];
  text: string;
  /** 幅（em） */
  width: number;
  /** このトークンの直前の改行種別 */
  brk: Break;
  /** 空白だけのトークン */
  space: boolean;
}

let parser: ReturnType<typeof loadDefaultJapaneseParser> | null = null;
function budoux() {
  parser ??= loadDefaultJapaneseParser();
  return parser;
}

const DIGIT = /^[0-9０-９]$/;

/** BudouX の文節境界（書記素インデックス）を返す */
export function phraseBoundaries(gs: string[]): Set<number> {
  const text = gs.join('');
  const set = new Set<number>();
  if (!text) return set;
  // コード単位オフセット → 書記素インデックス
  const offsetToIdx = new Map<number, number>();
  let off = 0;
  gs.forEach((g, i) => {
    offsetToIdx.set(off, i);
    off += g.length;
  });
  let pos = 0;
  for (const chunk of budoux().parse(text)) {
    pos += chunk.length;
    const idx = offsetToIdx.get(pos);
    if (idx !== undefined && idx > 0) set.add(idx);
  }
  return set;
}

type Opp = Break | 'none';

/** 書記素境界 p（gs[p-1] と gs[p] の間）の改行可否 */
function opportunity(prev: string, cur: string, phrase: boolean): Opp {
  const prevSpace = prev === ' ';
  const curSpace = cur === ' ';
  if (prevSpace || curSpace) {
    // 空白の前後は原則改行可。ただし禁則は守る
    if (curSpace && isLineEndForbidden(prev)) return 'none';
    return 'high';
  }
  if (isLineStartForbidden(cur)) return 'none';
  if (isLineEndForbidden(prev)) return 'none';
  if (ALNUM_RUN.test(prev) && ALNUM_RUN.test(cur)) return 'none';
  if (KATAKANA.test(prev) && KATAKANA.test(cur)) return 'none';
  if (CURRENCY.has(prev) && DIGIT.test(cur)) return 'none';
  if (DIGIT.test(prev) && NUMBER_SUFFIX.has(cur)) return 'none';
  if (prev === cur && NO_SPLIT_REPEAT.has(cur)) return 'none';
  return phrase ? 'high' : 'low';
}

/**
 * 正規化済みテキストを「分割してはいけない最小単位（トークン）」の列にする。
 * measurer に字形が無い書記素（絵文字など）は除去する。
 */
export function tokenize(text: string, measurer: Measurer): Token[] {
  const tokens: Token[] = [];
  const paragraphs = text.split('\n');
  paragraphs.forEach((para, pi) => {
    const gs = graphemes(para).filter((g) => g === ' ' || measurer.has(g));
    // 除去で生じた連続空白・先頭末尾空白を整理
    const cleaned: string[] = [];
    for (const g of gs) {
      if (g === ' ' && (cleaned.length === 0 || cleaned[cleaned.length - 1] === ' ')) continue;
      cleaned.push(g);
    }
    while (cleaned.length && cleaned[cleaned.length - 1] === ' ') cleaned.pop();
    if (cleaned.length === 0) return;

    const phrases = phraseBoundaries(cleaned);
    // 数量表現などの分割禁止区間（区間内部の境界は none）
    const inside = new Set<number>();
    for (const sp of noBreakSpans(cleaned)) for (let p = sp.start + 1; p < sp.end; p++) inside.add(p);
    let cur: string[] = [cleaned[0]];
    let curBrk: Break = pi > 0 && tokens.length > 0 ? 'force' : 'high';
    const flush = (next: Break) => {
      const t = cur.join('');
      tokens.push({ gs: cur, text: t, width: measurer.textEm(cur), brk: curBrk, space: t.trim() === '' });
      cur = [];
      curBrk = next;
    };
    for (let p = 1; p < cleaned.length; p++) {
      const opp = inside.has(p) ? 'none' : opportunity(cleaned[p - 1], cleaned[p], phrases.has(p));
      if (opp === 'none') {
        cur.push(cleaned[p]);
      } else {
        flush(opp);
        cur.push(cleaned[p]);
      }
    }
    flush('high');
  });
  return tokens;
}
