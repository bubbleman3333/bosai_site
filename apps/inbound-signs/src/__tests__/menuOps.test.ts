import { describe, expect, it } from 'vitest';
import { addCategory, addItem, canMove, moveCategory, moveItem, removeCategory, renameCategory, setItemCategory, sortByCategory } from '../lib/menuOps';
import { emptyItem, emptyMenuDoc, type MenuDoc } from '../lib/menu';
import { MAX_ITEMS } from '../config';

const doc = (): MenuDoc => ({
  categories: [
    { ja: '料理', en: 'Food' },
    { ja: 'ドリンク', en: 'Drinks' },
  ],
  items: [
    { ...emptyItem(1), ja: 'ビール' },
    { ...emptyItem(-1), ja: 'その他' },
    { ...emptyItem(0), ja: '餃子' },
    { ...emptyItem(0), ja: '枝豆' },
  ],
  fx: null,
});
const names = (d: MenuDoc) => d.items.map((i) => i.ja);

describe('menuOps', () => {
  it('sortByCategory: カテゴリ順 → カテゴリなし、同じカテゴリ内は元の順', () => {
    expect(names(sortByCategory(doc()))).toEqual(['餃子', '枝豆', 'ビール', 'その他']);
  });

  it('moveItem: 同じカテゴリ内だけで入れ替え、端では何もしない', () => {
    const d = sortByCategory(doc());
    expect(names(moveItem(d, 1, -1))).toEqual(['枝豆', '餃子', 'ビール', 'その他']);
    expect(moveItem(d, 2, -1)).toBe(d); // ビールの前にドリンクはない
    expect(canMove(d, 0, 1)).toBe(true);
    expect(canMove(d, 1, 1)).toBe(false);
    expect(moveItem(d, 99, 1)).toBe(d);
  });

  it('addItem: カテゴリの末尾に入る。上限で止まる', () => {
    const d = addItem(sortByCategory(doc()), 0);
    expect(d.items[2]).toMatchObject({ ja: '', category: 0 });
    const full = { ...emptyMenuDoc(), items: Array.from({ length: MAX_ITEMS }, () => emptyItem()) };
    expect(addItem(full)).toBe(full);
  });

  it('setItemCategory で並びも付け替わる', () => {
    expect(names(setItemCategory(sortByCategory(doc()), 3, 0))).toEqual(['餃子', '枝豆', 'その他', 'ビール']);
  });

  it('addCategory: 12 件まで、同名は足さない', () => {
    expect(addCategory(doc(), { ja: '料理', en: '' }).categories).toHaveLength(2);
    let d = emptyMenuDoc();
    for (let i = 0; i < 15; i++) d = addCategory(d, { ja: `c${i}`, en: '' });
    expect(d.categories).toHaveLength(12);
  });

  it('removeCategory: 品目はカテゴリなしへ、後ろの添字を詰める', () => {
    const d = removeCategory(doc(), 0);
    expect(d.categories).toEqual([{ ja: 'ドリンク', en: 'Drinks' }]);
    expect(d.items.map((i) => [i.ja, i.category])).toEqual([
      ['ビール', 0],
      ['その他', -1],
      ['餃子', -1],
      ['枝豆', -1],
    ]);
  });

  it('moveCategory: 品目の添字も付け替える。範囲外は何もしない', () => {
    const d = moveCategory(doc(), 0, 1);
    expect(d.categories[0].ja).toBe('ドリンク');
    expect(names(d)).toEqual(['ビール', '餃子', '枝豆', 'その他']);
    expect(d.items.find((i) => i.ja === '餃子')?.category).toBe(1);
    const base = doc();
    expect(moveCategory(base, 0, -1)).toBe(base);
  });

  it('renameCategory', () => {
    expect(renameCategory(doc(), 1, { en: 'Beverages' }).categories[1]).toEqual({ ja: 'ドリンク', en: 'Beverages' });
  });
});
