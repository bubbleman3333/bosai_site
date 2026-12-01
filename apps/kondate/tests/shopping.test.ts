import { describe, expect, it } from 'vitest';
import { BUILTIN_RECIPES } from '../src/data/recipes.ts';
import { AISLE_ORDER, aisleOf } from '../src/data/aisles.ts';
import { aggregate, inStock, normalizeName, shareText, shoppingFromRecipes, sortByAisle } from '../src/core/shopping.ts';
import { dishesForShopping, generateWeek } from '../src/core/menu.ts';

const by = (items: ReturnType<typeof aggregate>, name: string) => items.find((i) => i.name === name);

describe('買い物リストの合算と単位そろえ', () => {
  it('同じ材料の大さじ・小さじ・カップを合計して家庭の単位で', () => {
    const items = aggregate([
      { name: 'しょうゆ', amount: '大さじ1' },
      { name: '醤油', amount: '小さじ1' },
      { name: 'しょうゆ', amount: '大さじ1と1/2' },
    ]);
    expect(items.length).toBe(1);
    expect(by(items, 'しょうゆ')!.amount).toBe('大さじ2と小さじ2と1/2');
  });
  it('g と kg、個は単位ごとに', () => {
    const items = aggregate([
      { name: '豚こま切れ肉', amount: '200g' },
      { name: '豚こま切れ肉', amount: '0.3kg' },
      { name: '玉ねぎ', amount: '1/2個' },
      { name: 'たまねぎ', amount: '1個' },
      { name: '玉ねぎ', amount: '100g' },
    ]);
    expect(by(items, '豚こま切れ肉')!.amount).toBe('500g');
    expect(by(items, '玉ねぎ')!.amount).toBe('100g ＋ 1と1/2個');
  });
  it('体積と重さがまざる調味料は g にそろえる（砂糖 大さじ1 ＋ 50g → 59g）', () => {
    const items = aggregate([
      { name: '砂糖', amount: '大さじ1' },
      { name: '砂糖', amount: '50g' },
    ]);
    expect(by(items, '砂糖')!.amount).toBe('59g');
  });
  it('少々・適量は数えずに 1 回、水は入れない', () => {
    const items = aggregate([
      { name: '塩', amount: '少々' },
      { name: '塩', amount: '少々' },
      { name: '水', amount: '200ml' },
    ]);
    expect(items.map((i) => [i.name, i.amount])).toEqual([['塩', '少々']]);
  });
  it('人数に合わせて換算（2 人分のレシピを 4 人分）', () => {
    const r = BUILTIN_RECIPES.find((x) => x.id === 'buta-shougayaki')!;
    const items = shoppingFromRecipes([r], 4);
    expect(by(items, '豚ロース薄切り肉')!.amount).toBe('400g');
    expect(by(items, 'しょうゆ')!.amount).toBe('大さじ3');
    expect(by(items, '玉ねぎ')!.amount).toBe('1個');
    expect(by(items, 'しょうゆ')!.from).toEqual(['豚のしょうが焼き']);
  });
  it('1 週間の献立から作ると、同じ材料は 1 行になり、売り場がわかる', () => {
    const w = generateWeek(BUILTIN_RECIPES, {}, 2026, '2026-12-07').week;
    const items = shoppingFromRecipes(dishesForShopping(BUILTIN_RECIPES, w), 2);
    expect(new Set(items.map((i) => i.key)).size).toBe(items.length);
    expect(items.length).toBeGreaterThan(15);
    const sorted = sortByAisle(items, AISLE_ORDER);
    const idx = sorted.map((i) => AISLE_ORDER.indexOf(i.aisle));
    expect(idx).toEqual([...idx].sort((a, b) => a - b));
  });
  it('売り場の推定', () => {
    expect(aisleOf('玉ねぎ')).toBe('veg');
    expect(aisleOf('鶏もも肉')).toBe('meat');
    expect(aisleOf('さば（切り身）')).toBe('fish');
    expect(aisleOf('卵')).toBe('egg');
    expect(aisleOf('豆腐（木綿）')).toBe('tofu');
    expect(aisleOf('トマト缶')).toBe('dry');
    expect(aisleOf('しょうゆ')).toBe('seasoning');
    expect(aisleOf('鶏がらスープの素（顆粒）')).toBe('seasoning');
    expect(aisleOf('かに風味かまぼこ')).toBe('tofu');
    expect(aisleOf('たけのこ（水煮）')).toBe('dry');
    expect(aisleOf('白菜キムチ')).toBe('tofu');
  });
  it('最初から使えるレシピの材料は、ほぼすべて売り場がわかる', () => {
    const names = new Set(BUILTIN_RECIPES.flatMap((r) => r.ings.map(([n]) => normalizeName(n))));
    const other = [...names].filter((n) => aisleOf(n) === 'other' && n !== '水');
    expect(other).toEqual([]);
  });
  it('表記ゆれ・在庫・共有テキスト', () => {
    expect(normalizeName('塩（分量外）')).toBe('塩');
    expect(normalizeName('人参')).toBe('にんじん');
    expect(inStock('玉ねぎ', ['たまねぎ'])).toBe(true);
    expect(inStock('卵', ['牛乳'])).toBe(false);
    const t = shareText('買い物リスト', [{ name: '野菜', items: [{ name: '玉ねぎ', amount: '1個', checked: true }, { name: 'にんじん', amount: '', checked: false }] }]);
    expect(t).toBe('買い物リスト\n\n【野菜】\n☑ 玉ねぎ … 1個\n□ にんじん');
  });
});
