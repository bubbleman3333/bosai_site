import { describe, expect, it } from 'vitest';
import { formatRange, normalizeRangeText, parseRange, parseRangeGroups } from '../src/lib/range.ts';

describe('parseRange', () => {
  it('基本の書き方', () => {
    expect(parseRange('1-3,5', 10)).toEqual({ ok: true, pages: [0, 1, 2, 4] });
    expect(parseRange('2', 3)).toEqual({ ok: true, pages: [1] });
    expect(parseRange('8-', 10)).toEqual({ ok: true, pages: [7, 8, 9] });
    expect(parseRange('-3', 10)).toEqual({ ok: true, pages: [0, 1, 2] });
  });
  it('空欄・「すべて」は全ページ', () => {
    expect(parseRange('', 3)).toEqual({ ok: true, pages: [0, 1, 2] });
    expect(parseRange('すべて', 2)).toEqual({ ok: true, pages: [0, 1] });
    expect(parseRange(' all ', 2)).toEqual({ ok: true, pages: [0, 1] });
  });
  it('全角数字・全角ハイフン・読点・波ダッシュ・空白も読める', () => {
    expect(parseRange('１ー３、５', 10)).toEqual({ ok: true, pages: [0, 1, 2, 4] });
    expect(parseRange('2〜4 , 6', 10)).toEqual({ ok: true, pages: [1, 2, 3, 5] });
    expect(parseRange('1–2', 5)).toEqual({ ok: true, pages: [0, 1] });
    expect(normalizeRangeText(' 1 - 3 ,, 5 ,')).toBe('1-3,5');
  });
  it('逆順の範囲は降順（並べ替えに使える）', () => {
    expect(parseRange('5-3', 5)).toEqual({ ok: true, pages: [4, 3, 2] });
  });
  it('重複は残す／unique で取りのぞく', () => {
    expect(parseRange('1,1,2', 3)).toEqual({ ok: true, pages: [0, 0, 1] });
    expect(parseRange('1-3,2', 3, { unique: true })).toEqual({ ok: true, pages: [0, 1, 2] });
  });
  it('範囲外・0・読めない文字はエラー', () => {
    expect(parseRange('1-11', 10)).toEqual({ ok: false, error: 'ページは 10 までです（「1-11」）' });
    expect(parseRange('0', 10).ok).toBe(false);
    expect(parseRange('a', 10)).toEqual({ ok: false, error: '「a」はページ範囲として読めません' });
    expect(parseRange('1--2', 10).ok).toBe(false);
    expect(parseRange('-', 10).ok).toBe(false);
  });
});

describe('parseRangeGroups / formatRange', () => {
  it('項目ごとのグループに分ける', () => {
    const r = parseRangeGroups('1-3, 4-6, 7-', 8);
    expect(r).toEqual({ ok: true, groups: [[0, 1, 2], [3, 4, 5], [6, 7]], labels: ['1-3', '4-6', '7-8'] });
    expect(parseRangeGroups('', 8).ok).toBe(false);
  });
  it('連続をまとめて文字列に戻す', () => {
    expect(formatRange([0, 1, 2, 4])).toBe('1-3,5');
    expect(formatRange([4, 3])).toBe('5,4');
    expect(formatRange([])).toBe('');
    expect(formatRange([9])).toBe('10');
  });
  it('往復しても同じ', () => {
    for (const s of ['1-3,5', '2,4,6-9', '10']) {
      const r = parseRange(s, 20);
      expect(r.ok && formatRange(r.pages)).toBe(s);
    }
  });
});
