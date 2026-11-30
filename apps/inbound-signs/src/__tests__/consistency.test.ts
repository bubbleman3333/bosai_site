import { describe, expect, it } from 'vitest';
import { checkItem } from '../lib/consistency';

const codes = (allergens: string[], pictograms: string[]) => checkItem({ allergens, pictograms }).map((w) => w.code);

describe('checkItem（矛盾チェック）', () => {
  it('vegan × 動物性アレルゲン', () => {
    expect(codes(['egg'], ['vegan'])).toContain('vegan-animal');
    expect(codes(['milk', 'wheat'], ['vegan'])).toContain('vegan-animal');
    expect(codes(['wheat', 'soybean'], ['vegan'])).toEqual([]);
  });

  it('vegetarian × 肉・魚介アレルゲン（卵・乳は矛盾しない）', () => {
    expect(codes(['salmon'], ['vegetarian'])).toEqual(['vegetarian-meat']);
    expect(codes(['egg', 'milk'], ['vegetarian'])).toEqual([]);
  });

  it('vegan / vegetarian × 豚肉・牛肉・魚介だしのピクトグラム', () => {
    expect(codes([], ['vegetarian', 'seafood-stock'])).toEqual(['veg-pictogram']);
    expect(codes([], ['vegan', 'beef'])).toEqual(['veg-pictogram']);
    expect(codes([], ['vegetarian', 'spicy'])).toEqual([]);
  });

  it('no-pork × 豚肉（アレルゲンまたはピクトグラム）', () => {
    expect(codes(['pork'], ['no-pork'])).toEqual(['no-pork']);
    expect(codes([], ['no-pork', 'pork'])).toEqual(['no-pork']);
    expect(codes(['beef'], ['no-pork'])).toEqual([]);
  });

  it('no-alcohol × アルコール', () => {
    expect(codes([], ['no-alcohol', 'alcohol'])).toEqual(['no-alcohol']);
    expect(codes([], ['no-alcohol'])).toEqual([]);
  });

  it('vegan があるのに vegetarian がないのは矛盾ではない', () => {
    expect(codes([], ['vegan'])).toEqual([]);
  });

  it('複数の矛盾をまとめて返す', () => {
    expect(codes(['pork', 'egg'], ['vegan', 'vegetarian', 'no-pork', 'alcohol', 'no-alcohol', 'pork'])).toEqual([
      'vegan-animal',
      'vegetarian-meat',
      'veg-pictogram',
      'no-pork',
      'no-alcohol',
    ]);
  });
});
