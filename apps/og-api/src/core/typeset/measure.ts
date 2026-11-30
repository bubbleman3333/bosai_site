import type { Font } from 'opentype.js';

/** 幅を持たない（描画上 0 幅として扱う）コードポイント */
function isZeroWidth(cp: number): boolean {
  return (
    cp === 0x200d ||
    (cp >= 0xfe00 && cp <= 0xfe0f) ||
    (cp >= 0x0300 && cp <= 0x036f) ||
    (cp >= 0x3099 && cp <= 0x309a)
  );
}

/**
 * opentype.js による幅計測。フォントは優先順のチェーンで渡す（最初に字形を持つフォントを使う）。
 * 幅は em 単位で返す（fontSize を掛けると px）。カーニングは使わない。
 */
export class Measurer {
  private cache = new Map<string, number | null>();
  constructor(private readonly fonts: Font[]) {
    if (fonts.length === 0) throw new Error('Measurer: font chain is empty');
  }

  private glyphAdvanceEm(cp: number): number | null {
    const ch = String.fromCodePoint(cp);
    for (const f of this.fonts) {
      const idx = f.charToGlyphIndex(ch);
      if (idx > 0) {
        const g = f.glyphs.get(idx);
        return (g.advanceWidth ?? 0) / f.unitsPerEm;
      }
    }
    return null;
  }

  /** 書記素 1 つの幅（em）。どのフォントにも字形が無ければ null */
  widthEm(g: string): number | null {
    const hit = this.cache.get(g);
    if (hit !== undefined) return hit;
    let w: number | null = null;
    let first = true;
    for (const ch of g) {
      const cp = ch.codePointAt(0)!;
      if (isZeroWidth(cp)) continue;
      const a = this.glyphAdvanceEm(cp);
      if (first) {
        if (a === null) {
          w = null;
          break;
        }
        w = a;
        first = false;
      } else if (a !== null) {
        w = (w ?? 0) + a;
      }
    }
    this.cache.set(g, w);
    return w;
  }

  has(g: string): boolean {
    return this.widthEm(g) !== null;
  }

  /** 文字列の幅（em）。字形の無い書記素は 0 として数える */
  textEm(graphemeList: string[] | string): number {
    const list = typeof graphemeList === 'string' ? Array.from(new Intl.Segmenter('ja', { granularity: 'grapheme' }).segment(graphemeList), (s) => s.segment) : graphemeList;
    let w = 0;
    for (const g of list) w += this.widthEm(g) ?? 0;
    return w;
  }
}
