import { describe, expect, it } from 'vitest';
import { arrayMove, groupOrder, initHistory, moveItems, normRot, nudge, push, redo, reorderGroups, undo, LIMIT } from '../src/lib/order.ts';

const L = ['a', 'b', 'c', 'd', 'e'];

describe('moveItems（ドラッグで差しこむ）', () => {
  it('1 つを後ろへ・前へ', () => {
    expect(moveItems(L, (x) => x === 'a', 3)).toEqual(['b', 'c', 'a', 'd', 'e']);
    expect(moveItems(L, (x) => x === 'e', 0)).toEqual(['e', 'a', 'b', 'c', 'd']);
    expect(moveItems(L, (x) => x === 'b', 5)).toEqual(['a', 'c', 'd', 'e', 'b']);
  });
  it('同じ位置なら変わらない', () => {
    expect(moveItems(L, (x) => x === 'c', 2)).toEqual(L);
    expect(moveItems(L, (x) => x === 'c', 3)).toEqual(L);
  });
  it('離れた複数を、相対順を保ってまとめて移動', () => {
    expect(moveItems(L, (x) => x === 'a' || x === 'd', 3)).toEqual(['b', 'c', 'a', 'd', 'e']);
    expect(moveItems(L, (x) => x === 'b' || x === 'e', 0)).toEqual(['b', 'e', 'a', 'c', 'd']);
  });
  it('何も選ばれていなければそのまま', () => {
    expect(moveItems(L, () => false, 2)).toBe(L);
  });
});

describe('nudge（キーボードで 1 つずらす）', () => {
  it('前・後ろ', () => {
    expect(nudge(L, (x) => x === 'c', -1)).toEqual(['a', 'c', 'b', 'd', 'e']);
    expect(nudge(L, (x) => x === 'c', 1)).toEqual(['a', 'b', 'd', 'c', 'e']);
  });
  it('複数・端では動かない', () => {
    expect(nudge(L, (x) => x === 'b' || x === 'c', 1)).toEqual(['a', 'd', 'b', 'c', 'e']);
    expect(nudge(L, (x) => x === 'a', -1)).toBe(L);
    expect(nudge(L, (x) => x === 'e', 1)).toBe(L);
  });
});

describe('ファイル単位の並べ替え', () => {
  const pages = [
    { f: 'A', p: 1 },
    { f: 'A', p: 2 },
    { f: 'B', p: 1 },
    { f: 'C', p: 1 },
    { f: 'A', p: 3 },
  ];
  it('出てくる順', () => {
    expect(groupOrder(pages, (x) => x.f)).toEqual(['A', 'B', 'C']);
  });
  it('ブロックごとに並べかえ、中の順は保つ（離れていた同じファイルのページはまとまる）', () => {
    expect(reorderGroups(pages, (x) => x.f, ['C', 'A', 'B']).map((x) => x.f + x.p)).toEqual(['C1', 'A1', 'A2', 'A3', 'B1']);
  });
  it('arrayMove', () => {
    expect(arrayMove(['A', 'B', 'C'], 0, 2)).toEqual(['B', 'C', 'A']);
    expect(arrayMove(['A', 'B', 'C'], 2, 0)).toEqual(['C', 'A', 'B']);
  });
});

describe('回転・履歴', () => {
  it('normRot', () => {
    expect([0, 90, 180, 270, 360, -90, 450, -270].map(normRot)).toEqual([0, 90, 180, 270, 0, 270, 90, 90]);
  });
  it('元に戻す・やり直す', () => {
    let h = initHistory([1]);
    h = push(h, [1, 2]);
    h = push(h, [1, 2, 3]);
    h = undo(h);
    expect(h.present).toEqual([1, 2]);
    h = undo(h);
    expect(h.present).toEqual([1]);
    h = undo(h);
    expect(h.present).toEqual([1]);
    h = redo(h);
    expect(h.present).toEqual([1, 2]);
    h = push(h, [9]);
    expect(h.future).toEqual([]);
    expect(redo(h)).toBe(h);
  });
  it('履歴は上限まで', () => {
    let h = initHistory(0);
    for (let i = 1; i <= LIMIT + 20; i++) h = push(h, i);
    expect(h.past.length).toBe(LIMIT);
  });
});
