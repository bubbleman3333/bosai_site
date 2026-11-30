import { describe, expect, it } from 'vitest';
import { normalizeMenu } from '../lib/menu';

const base = { ja: 'a', romaji: '', en: '', price: 100, allergens: [], pictograms: [] };

describe('normalizeMenu', () => {
  it('前後の空白を除き、上限を超える文字列を切り詰める', () => {
    const m = normalizeMenu({ shop: '  店  ', shopEn: 'x'.repeat(100), items: [{ ...base, ja: ' ' + 'あ'.repeat(50) + ' ' }] });
    expect(m?.shop).toBe('店');
    expect(m?.shopEn).toHaveLength(60);
    expect(m?.items[0].ja).toHaveLength(40);
  });

  it('未知の ID を除き、重複を 1 つにする', () => {
    const m = normalizeMenu({ shop: '', shopEn: '', items: [{ ...base, allergens: ['egg', 'unknown', 'egg', 'wheat'], pictograms: ['pork', 'halal', 'pork'] }] });
    expect(m?.items[0].allergens).toEqual(['wheat', 'egg']); // カタログ順
    expect(m?.items[0].pictograms).toEqual(['pork']);
  });

  it('価格が負・小数・NaN・文字列・上限超えのとき null', () => {
    for (const price of [-1, 1.5, NaN, '500', 1000000]) {
      expect(normalizeMenu({ shop: '', shopEn: '', items: [{ ...base, price }] })?.items[0].price).toBeNull();
    }
    expect(normalizeMenu({ shop: '', shopEn: '', items: [{ ...base, price: 0 }] })?.items[0].price).toBe(0);
  });

  it('オブジェクトでない入力は null', () => {
    for (const v of [null, undefined, 1, 'str', [], true]) expect(normalizeMenu(v)).toBeNull();
    expect(normalizeMenu({ shop: 'x' })).toBeNull();
  });
});

import { emptyItem, emptyMenu } from '../lib/menu';
describe('空の値', () => {
  it('emptyItem / emptyMenu', () => {
    expect(emptyItem()).toEqual({ ja: '', romaji: '', en: '', price: null, allergens: [], pictograms: [] });
    expect(emptyMenu()).toEqual({ shop: '', shopEn: '', items: [] });
  });
});
