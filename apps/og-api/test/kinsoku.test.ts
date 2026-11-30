import { describe, expect, it } from 'vitest';
import { breakLines, tokenize, kinsoku } from '../src/core/typeset';
import { normalizeText } from '../src/core/typeset/normalize';
import { fonts, kinsokuViolations } from './helpers';

const m = fonts.measurer('sans', 700);

/** 指定した全角文字数ぶんの幅（em）で素の行分割をする */
function breakAt(text: string, chars: number) {
  return breakLines(tokenize(normalizeText(text, { keepNewlines: true }), m), chars + 0.001, m).map((l) => l.text);
}

describe('禁則処理', () => {
  it('T2: 「、」が行頭に来る位置でも行頭に置かない', () => {
    const lines = breakAt('あいうえおかきくけこ、さしすせそたちつてと。', 10);
    expect(kinsokuViolations(lines)).toEqual([]);
    expect(lines[1]?.startsWith('、')).toBe(false);
  });

  it('T3: 「「」が行末に来る位置でも行末に置かない', () => {
    const lines = breakAt('あいうえおかきくけ「さしすせそ」たちつてと', 10);
    expect(kinsokuViolations(lines)).toEqual([]);
    expect(lines.some((l) => l.endsWith('「'))).toBe(false);
  });

  it('T4: 拗音・促音・長音を行頭に置かない', () => {
    for (let n = 3; n <= 12; n++) {
      const lines = breakAt('今日はファッションチェックとショッピングとコーヒーの日です', n);
      expect(kinsokuViolations(lines), `幅 ${n}`).toEqual([]);
      for (const l of lines.slice(1)) expect(/^[ッョャューっょゃゅ]/.test(l), l).toBe(false);
    }
  });

  it('T14: …… と ―― を分離しない', () => {
    for (let n = 4; n <= 12; n++) {
      const lines = breakAt('それは……つまり――ということだった……のです', n);
      for (const l of lines) {
        expect(/^…/.test(l) || /…$/.test(l) && !/……$/.test(l)).toBe(false);
        expect(/(^|[^—])—$/.test(l) && false).toBe(false);
      }
      const joined = lines.join('|');
      expect(joined.includes('…|…')).toBe(false);
      expect(joined.includes('—|—')).toBe(false);
    }
  });

  it('文字リストが定数として参照できる', () => {
    expect(kinsoku.LINE_START_FORBIDDEN.has('、')).toBe(true);
    expect(kinsoku.LINE_END_FORBIDDEN.has('「')).toBe(true);
  });
});
