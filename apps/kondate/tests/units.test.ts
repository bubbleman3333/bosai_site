import { describe, expect, it } from 'vitest';
import { FOODS, GROUPS, foodById, gramsPer, searchFoods } from '../src/data/foods.ts';
import {
  countText,
  fracText,
  fromGrams,
  gasFromElectric,
  gramText,
  gramsToHousehold,
  householdVolume,
  mmss,
  moldRatio,
  parseAmount,
  parseNumber,
  scaleLines,
  scaleText,
  splitLine,
  toGrams,
  wattSeconds,
  cToF,
  fToC,
} from '../src/core/units.ts';

describe('食品のデータ', () => {
  it('80 種類以上・id が重ならない・値が正', () => {
    expect(FOODS.length).toBeGreaterThanOrEqual(80);
    expect(new Set(FOODS.map((f) => f.id)).size).toBe(FOODS.length);
    for (const f of FOODS) {
      expect(f.tbsp, f.id).toBeGreaterThan(0);
      expect(GROUPS.some((g) => g.id === f.group), f.id).toBe(true);
    }
  });
  it('よく聞く目安: 砂糖 9g・塩 18g・しょうゆ 18g・小麦粉 9g・油 12g（大さじ 1）', () => {
    expect(gramsPer(foodById('satou')!, 'tbsp')).toBe(9);
    expect(gramsPer(foodById('satou')!, 'tsp')).toBe(3);
    expect(gramsPer(foodById('shio')!, 'tsp')).toBe(6);
    expect(gramsPer(foodById('shouyu')!, 'tbsp')).toBe(18);
    expect(gramsPer(foodById('hakurikiko')!, 'cup')).toBe(110);
    expect(gramsPer(foodById('abura')!, 'tbsp')).toBe(12);
    expect(gramsPer(foodById('mizu')!, 'cup')).toBe(200);
  });
  it('よみで探せる（ひらがな・カタカナ）', () => {
    expect(searchFoods('さとう').map((f) => f.id)).toContain('satou');
    expect(searchFoods('マヨ').map((f) => f.id)).toContain('mayo');
    expect(searchFoods('こむぎこ').map((f) => f.id)).toContain('hakurikiko');
  });
});

describe('大さじ・小さじ・カップ ⇔ g の往復', () => {
  it('どの食品でも スプーン → g → スプーン で元に戻る', () => {
    for (const f of FOODS) {
      for (const u of ['tbsp', 'tsp', 'cup'] as const) {
        for (const n of [0.25, 0.5, 1, 1.5, 2, 3.75]) {
          const g = toGrams(f, u, n);
          expect(fromGrams(f, u, g)).toBeCloseTo(n, 10);
        }
      }
    }
  });
  it('g → 家庭の単位', () => {
    expect(gramsToHousehold(foodById('satou')!, 9)).toBe('大さじ1');
    expect(gramsToHousehold(foodById('shio')!, 3)).toBe('小さじ1/2');
    expect(gramsToHousehold(foodById('shouyu')!, 27)).toBe('大さじ1と1/2');
    expect(gramsToHousehold(foodById('satou')!, 12)).toBe('大さじ1と小さじ1');
  });
});

describe('家庭の単位での表示', () => {
  it('大さじ・小さじの組み合わせ', () => {
    expect(householdVolume(15)).toBe('大さじ1');
    expect(householdVolume(5)).toBe('小さじ1');
    expect(householdVolume(7.5)).toBe('大さじ1/2');
    expect(householdVolume(17.5)).toBe('大さじ1と小さじ1/2');
    expect(householdVolume(20)).toBe('大さじ1と小さじ1');
    expect(householdVolume(22.5)).toBe('大さじ1と1/2');
    expect(householdVolume(37.5)).toBe('大さじ2と1/2');
    expect(householdVolume(2.5)).toBe('小さじ1/2');
    expect(householdVolume(1.25)).toBe('小さじ1/4');
    expect(householdVolume(6.25)).toBe('小さじ1と1/4');
    expect(householdVolume(3.75)).toBe('小さじ3/4');
    expect(householdVolume(0.3)).toBe('少々');
    expect(householdVolume(14.6)).toBe('大さじ1');
  });
  it('100mL 以上はカップ', () => {
    expect(householdVolume(200)).toBe('カップ1');
    expect(householdVolume(100)).toBe('カップ1/2');
    expect(householdVolume(150)).toBe('カップ3/4');
    expect(householdVolume(300)).toBe('カップ1と1/2');
    expect(householdVolume(230)).toBe('カップ1と大さじ2');
    expect(householdVolume(215)).toBe('カップ1と大さじ1');
  });
  it('分数・g・個', () => {
    expect(fracText(1.5)).toBe('1と1/2');
    expect(fracText(0.75)).toBe('3/4');
    expect(fracText(2)).toBe('2');
    expect(gramText(212)).toBe('210g');
    expect(gramText(37.4)).toBe('37g');
    expect(gramText(2.3)).toBe('2.5g');
    expect(gramText(1250)).toBe('1.25kg');
    expect(countText(1.25, '個')).toBe('1と1/4個');
    expect(countText(2.5, '本')).toBe('2と1/2本');
    expect(countText(3.3, '枚')).toBe('3と1/2枚');
  });
});

describe('分量の読み取り', () => {
  it('いろいろな書き方', () => {
    expect(parseNumber('1と1/2')).toBe(1.5);
    expect(parseNumber('１／２')).toBe(0.5);
    expect(parseAmount('大さじ1と1/2')).toEqual({ kind: 'vol', ml: 22.5 });
    expect(parseAmount('小さじ1/2')).toEqual({ kind: 'vol', ml: 2.5 });
    expect(parseAmount('大さじ1と小さじ1')).toEqual({ kind: 'vol', ml: 20 });
    expect(parseAmount('カップ1')).toEqual({ kind: 'vol', ml: 200 });
    expect(parseAmount('1/2カップ')).toEqual({ kind: 'vol', ml: 100 });
    expect(parseAmount('200ml')).toEqual({ kind: 'vol', ml: 200 });
    expect(parseAmount('200cc')).toEqual({ kind: 'vol', ml: 200 });
    expect(parseAmount('150g')).toEqual({ kind: 'mass', g: 150 });
    expect(parseAmount('1.2kg')).toEqual({ kind: 'mass', g: 1200 });
    expect(parseAmount('1/2個')).toEqual({ kind: 'count', n: 0.5, unit: '個' });
    expect(parseAmount('2かけ')).toEqual({ kind: 'count', n: 2, unit: 'かけ' });
    expect(parseAmount('1〜2本')).toEqual({ kind: 'count', n: 1, unit: '本' });
    expect(parseAmount('少々')).toEqual({ kind: 'text', text: '少々' });
    expect(parseAmount('適量')).toEqual({ kind: 'text', text: '適量' });
  });
  it('材料の行を名前と分量に分ける', () => {
    expect(splitLine('玉ねぎ 1/2個')).toEqual({ name: '玉ねぎ', amount: '1/2個' });
    expect(splitLine('・しょうゆ　大さじ2')).toEqual({ name: 'しょうゆ', amount: '大さじ2' });
    expect(splitLine('塩 少々')).toEqual({ name: '塩', amount: '少々' });
    expect(splitLine('豚こま切れ肉200g')).toEqual({ name: '豚こま切れ肉', amount: '200g' });
    expect(splitLine('砂糖大さじ1')).toEqual({ name: '砂糖', amount: '大さじ1' });
    expect(splitLine('   ')).toBeNull();
  });
});

describe('人数換算', () => {
  it('2 人分 → 5 人分（2.5 倍）', () => {
    expect(scaleText('大さじ1', 2.5)).toBe('大さじ2と1/2');
    expect(scaleText('小さじ1/2', 2.5)).toBe('小さじ1と1/4');
    expect(scaleText('大さじ1と1/2', 2.5)).toBe('大さじ3と小さじ2と1/4');
    expect(scaleText('200g', 2.5)).toBe('500g');
    expect(scaleText('1個', 2.5)).toBe('2と1/2個');
    expect(scaleText('少々', 2.5)).toBe('少々');
  });
  it('2 人分 → 3 人分で「大さじ1と小さじ1/2」', () => {
    expect(scaleText('大さじ1', 1.5)).toBe('大さじ1と1/2');
    expect(scaleText('小さじ1', 3.5)).toBe('大さじ1と小さじ1/2');
  });
  it('4 人分 → 1 人分', () => {
    expect(scaleText('大さじ2', 0.25)).toBe('大さじ1/2');
    expect(scaleText('大さじ1', 0.25)).toBe('小さじ3/4');
    expect(scaleText('カップ1', 0.25)).toBe('大さじ3と小さじ1');
  });
  it('複数行', () => {
    const out = scaleLines('豚こま切れ肉 200g\nしょうゆ 大さじ1\n塩 少々', 2, 5);
    expect(out).toEqual([
      { name: '豚こま切れ肉', before: '200g', after: '500g' },
      { name: 'しょうゆ', before: '大さじ1', after: '大さじ2と1/2' },
      { name: '塩', before: '少々', after: '少々' },
    ]);
  });
});

describe('型・レンジ・オーブン', () => {
  it('丸型 18cm → 21cm は面積比 (21/18)^2 ≒ 1.36 倍', () => {
    expect(moldRatio({ shape: 'round', a: 18 }, { shape: 'round', a: 21 })).toBeCloseTo((21 / 18) ** 2, 10);
    expect(moldRatio({ shape: 'round', a: 18 }, { shape: 'round', a: 15 })).toBeCloseTo(0.694, 3);
    expect(moldRatio({ shape: 'square', a: 18 }, { shape: 'round', a: 18 })).toBeCloseTo(Math.PI / 4, 10);
    expect(moldRatio({ shape: 'rect', a: 20, b: 30 }, { shape: 'square', a: 15 })).toBeCloseTo(225 / 600, 10);
  });
  it('500W 2分 → 600W 1分40秒、600W → 1000W', () => {
    expect(wattSeconds(120, 500, 600)).toBe(100);
    expect(mmss(wattSeconds(120, 500, 600))).toBe('1分40秒');
    expect(mmss(wattSeconds(180, 600, 1000))).toBe('1分50秒');
    expect(mmss(wattSeconds(60, 600, 500))).toBe('1分10秒');
    expect(mmss(30)).toBe('30秒');
    expect(mmss(43)).toBe('45秒');
  });
  it('温度', () => {
    expect(cToF(180)).toBe(356);
    expect(fToC(350)).toBeCloseTo(176.67, 2);
    expect(gasFromElectric(180)).toEqual({ low: 160, high: 170 });
  });
});
