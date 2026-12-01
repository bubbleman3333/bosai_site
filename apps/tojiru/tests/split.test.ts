import { describe, expect, it } from 'vitest';
import { planSplit } from '../src/lib/split.ts';

const pages = (r: ReturnType<typeof planSplit>) => (r.ok ? r.parts.map((p) => p.pages) : r.error);

describe('planSplit', () => {
  it('◯ページごと（端数は最後に）', () => {
    expect(pages(planSplit(7, { mode: 'every', every: 3 }))).toEqual([[0, 1, 2], [3, 4, 5], [6]]);
    const r = planSplit(7, { mode: 'every', every: 3 });
    expect(r.ok && r.parts.map((p) => p.label)).toEqual(['1-3', '4-6', '7']);
    expect(planSplit(3, { mode: 'every', every: 3 }).ok).toBe(false);
    expect(planSplit(3, { mode: 'every', every: 0 }).ok).toBe(false);
  });
  it('1 ページずつ', () => {
    expect(pages(planSplit(3, { mode: 'single' }))).toEqual([[0], [1], [2]]);
  });
  it('範囲ごと（重なり・飛ばしも可）', () => {
    expect(pages(planSplit(10, { mode: 'ranges', ranges: '1-3,4-6,7-' }))).toEqual([[0, 1, 2], [3, 4, 5], [6, 7, 8, 9]]);
    expect(pages(planSplit(10, { mode: 'ranges', ranges: '2,5-6' }))).toEqual([[1], [4, 5]]);
    expect(planSplit(5, { mode: 'ranges', ranges: '1-9' })).toEqual({ ok: false, error: 'ページは 5 までです（「1-9」）' });
  });
  it('しおりごと（最初のしおりより前のページも 1 つのファイルに）', () => {
    const r = planSplit(8, {
      mode: 'bookmarks',
      bookmarks: [
        { at: 2, title: '第1章' },
        { at: 5, title: '第2章' },
        { at: 5, title: '第2章（重複）' },
      ],
    });
    expect(pages(r)).toEqual([[0, 1], [2, 3, 4], [5, 6, 7]]);
    expect(r.ok && r.parts.map((p) => p.title)).toEqual([undefined, '第1章', '第2章']);
    expect(planSplit(8, { mode: 'bookmarks', bookmarks: [] }).ok).toBe(false);
    expect(pages(planSplit(4, { mode: 'bookmarks', bookmarks: [{ at: 0, title: 'A' }] }))).toEqual([[0, 1, 2, 3]]);
  });
  it('ハサミで区切る', () => {
    expect(pages(planSplit(6, { mode: 'cut', cuts: [1, 3] }))).toEqual([[0, 1], [2, 3], [4, 5]]);
    expect(pages(planSplit(6, { mode: 'cut', cuts: [5] }))).toMatch(/区切る位置/);
    expect(planSplit(6, { mode: 'cut', cuts: [] }).ok).toBe(false);
  });
  it('ページが無い', () => {
    expect(planSplit(0, { mode: 'single' }).ok).toBe(false);
  });
});
