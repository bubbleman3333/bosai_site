import { describe, expect, it } from 'vitest';
import { ageTable, humanAge, humanAgeExact, stageOf } from '../src/core/age.ts';
import { addMonths, ageText, diffDays, monthsBetween } from '../src/core/date.ts';
import { defaultFactorId, der, foodPlan, gramsFor, per100g, rer, treatLimit } from '../src/core/food.ts';
import {
  byCategory,
  changePct,
  checkStreak,
  dayComplete,
  dueState,
  inSeason,
  isBigChange,
  markDone,
  monthlyAverage,
  monthlyTotals,
  moveIntoSeason,
  nextDue,
  periodTotal,
  simulate,
  SIM_PRESETS,
  upcoming,
  weightChange,
} from '../src/core/records.ts';
import { csvCell, csvLines, normalize, parseBackup, backupJson, emptyStore } from '../src/core/store.ts';
import type { CareItem, CostRec, WeightRec } from '../src/core/types.ts';

describe('年齢換算（目安）', () => {
  it('小型犬・猫: 1 歳 15、2 歳 24、そのあと 1 年 4 歳ずつ', () => {
    for (const k of ['small', 'cat'] as const) {
      expect(humanAge(k, 12)).toBe(15);
      expect(humanAge(k, 24)).toBe(24);
      expect(humanAge(k, 36)).toBe(28);
      expect(humanAge(k, 120)).toBe(56);
      expect(humanAge(k, 240)).toBe(96);
    }
  });
  it('中型犬は 2 歳から 1 年 5 歳ずつ', () => {
    expect(humanAge('medium', 12)).toBe(15);
    expect(humanAge('medium', 24)).toBe(24);
    expect(humanAge('medium', 36)).toBe(29);
    expect(humanAge('medium', 120)).toBe(64);
  });
  it('大型犬: 1 歳 12、2 歳 19、そのあと 7 歳ずつ／超大型犬: 12・22・8 歳ずつ', () => {
    expect(humanAge('large', 12)).toBe(12);
    expect(humanAge('large', 24)).toBe(19);
    expect(humanAge('large', 36)).toBe(26);
    expect(humanAge('large', 120)).toBe(75);
    expect(humanAge('giant', 12)).toBe(12);
    expect(humanAge('giant', 24)).toBe(22);
    expect(humanAge('giant', 120)).toBe(86);
  });
  it('1 歳までは月齢で育ち方をなぞる（0 か月は 0、6 か月は 9 歳）。境目の前後で連続', () => {
    expect(humanAge('small', 0)).toBe(0);
    expect(humanAge('small', 1)).toBe(1);
    expect(humanAge('small', 2)).toBe(3);
    expect(humanAge('cat', 6)).toBe(9);
    expect(humanAge('small', 9)).toBe(13);
    expect(humanAge('large', 6)).toBe(7); // 12 × 9/15 = 7.2
    expect(humanAge('small', 18)).toBe(19); // 15 + 4.5
    expect(humanAge('small', 30)).toBe(26);
    expect(humanAge('small', -5)).toBe(0);
    for (const m of [11.999, 12, 12.001, 23.999, 24, 24.001]) {
      expect(Math.abs(humanAgeExact('medium', m) - humanAgeExact('medium', Math.round(m)))).toBeLessThan(0.01);
    }
  });
  it('年齢が上がるほど換算も単調に増える', () => {
    for (const k of ['small', 'medium', 'large', 'giant', 'cat'] as const) {
      for (let m = 1; m < 300; m++) expect(humanAgeExact(k, m)).toBeGreaterThan(humanAgeExact(k, m - 1));
    }
  });
  it('早見表は 1〜20 歳', () => {
    const t = ageTable(20);
    expect(t).toHaveLength(20);
    expect(t[0]).toEqual({ years: 1, small: 15, medium: 15, large: 12, giant: 12, cat: 15 });
    expect(t[9].large).toBe(75);
  });
  it('ライフステージの境目', () => {
    expect(stageOf('small', 11)).toBe('young');
    expect(stageOf('small', 12)).toBe('adult');
    expect(stageOf('large', 17)).toBe('young');
    expect(stageOf('large', 18)).toBe('adult');
    expect(stageOf('giant', 23)).toBe('young');
    expect(stageOf('small', 83)).toBe('adult');
    expect(stageOf('small', 84)).toBe('senior');
    expect(stageOf('large', 72)).toBe('senior');
    expect(stageOf('giant', 60)).toBe('senior');
    expect(stageOf('small', 132)).toBe('highSenior');
    expect(stageOf('medium', 120)).toBe('highSenior');
    expect(stageOf('cat', 131)).toBe('senior');
    expect(stageOf('cat', 132)).toBe('highSenior');
  });
});

describe('月齢', () => {
  it('誕生日の日が来たら 1 か月', () => {
    expect(monthsBetween('2025-03-10', '2025-04-09')).toBe(0);
    expect(monthsBetween('2025-03-10', '2025-04-10')).toBe(1);
    expect(monthsBetween('2023-12-11', '2026-12-11')).toBe(36);
    expect(monthsBetween('2023-12-12', '2026-12-11')).toBe(35);
  });
  it('月末生まれ: その日がない月は月末で数える／うるう日', () => {
    expect(monthsBetween('2026-01-31', '2026-02-27')).toBe(0);
    expect(monthsBetween('2026-01-31', '2026-02-28')).toBe(1);
    expect(monthsBetween('2026-01-31', '2026-04-30')).toBe(3);
    expect(monthsBetween('2024-02-29', '2025-02-28')).toBe(12);
  });
  it('未来の誕生日は 0、表記', () => {
    expect(monthsBetween('2027-01-01', '2026-12-01')).toBe(0);
    expect(ageText(0)).toBe('0か月');
    expect(ageText(5)).toBe('5か月');
    expect(ageText(12)).toBe('1歳');
    expect(ageText(38)).toBe('3歳2か月');
  });
  it('日付の計算', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15');
    expect(addMonths('2024-02-29', 12)).toBe('2025-02-28');
    expect(diffDays('2026-12-01', '2027-01-01')).toBe(31);
  });
});

describe('ごはん（RER と係数）', () => {
  it('RER = 70 × 体重^0.75', () => {
    expect(rer(1)).toBeCloseTo(70, 6);
    expect(rer(10)).toBeCloseTo(393.6, 1);
    expect(rer(16)).toBeCloseTo(560, 6); // 16^0.75 = 8
    expect(rer(0)).toBe(0);
    expect(rer(-3)).toBe(0);
    expect(rer(NaN)).toBe(0);
  });
  it('DER = RER × 係数', () => {
    expect(der(16, 1.6)).toBeCloseTo(896, 6);
    expect(der(4, 1.2)).toBeCloseTo(70 * Math.pow(4, 0.75) * 1.2, 6);
    expect(der(10, 0)).toBe(0);
  });
  it('はじめの係数: 月齢・避妊去勢・シニア', () => {
    expect(defaultFactorId('dog', 3, false)).toBe('puppy4');
    expect(defaultFactorId('dog', 4, false)).toBe('puppy12');
    expect(defaultFactorId('dog', 11, true)).toBe('puppy12');
    expect(defaultFactorId('dog', 12, true)).toBe('dogNeutered');
    expect(defaultFactorId('dog', 30, false)).toBe('dogIntact');
    expect(defaultFactorId('dog', 100, true, true)).toBe('dogSenior');
    expect(defaultFactorId('dog', null, true)).toBe('dogNeutered');
    expect(defaultFactorId('cat', 6, false)).toBe('kitten');
    expect(defaultFactorId('cat', 24, true)).toBe('catNeutered');
    expect(defaultFactorId('cat', 24, false)).toBe('catIntact');
  });
  it('フードの量と回数割り（16kg・係数 1.6・350kcal/100g・2 回）', () => {
    const r = foodPlan({ kg: 16, factor: 1.6, kcal100: 350, times: 2 });
    expect(r.rer).toBe(560);
    expect(r.der).toBe(896);
    expect(r.perDay).toBe(256); // 896 / 3.5
    expect(r.perMeal).toBe(128);
    expect(r.treatLimit).toBe(90);
    expect(r.treatOver).toBe(false);
    expect(r.cups).toBeNull();
  });
  it('3 回・端数は小数 1 桁、カップの目安', () => {
    const r = foodPlan({ kg: 16, factor: 1.6, kcal100: 350, times: 3, gramsPerCup: 80 });
    expect(r.perMeal).toBe(85.3);
    expect(r.cups).toBe(3.2);
    expect(foodPlan({ kg: 16, factor: 1.6, kcal100: 350, times: 0 }).times).toBe(1);
  });
  it('おやつは 1 日の 10% が上限の目安。おやつのぶんフードを減らす', () => {
    expect(treatLimit(500)).toBe(50);
    const ok = foodPlan({ kg: 16, factor: 1.6, kcal100: 350, times: 2, treatKcal: 89.6 });
    expect(ok.treatOver).toBe(false);
    expect(ok.foodKcal).toBe(806);
    expect(ok.perDay).toBeCloseTo(230.4, 1);
    const over = foodPlan({ kg: 16, factor: 1.6, kcal100: 350, times: 2, treatKcal: 91 });
    expect(over.treatOver).toBe(true);
    expect(foodPlan({ kg: 2, factor: 1, kcal100: 350, times: 2, treatKcal: 9999 }).perDay).toBe(0);
  });
  it('kcal/kg の表示を 100g あたりに。0 や空はゼロ', () => {
    expect(per100g(3500, 'kg')).toBe(350);
    expect(per100g(350, '100g')).toBe(350);
    expect(gramsFor(350, 0)).toBe(0);
    expect(gramsFor(0, 350)).toBe(0);
  });
});

const W = (date: string, kg: number): WeightRec => ({ id: date, petId: 'p', date, kg });

describe('体重の増減', () => {
  it('増減の割合', () => {
    expect(changePct(5, 5.5)).toBe(10);
    expect(changePct(4, 3.9)).toBe(-2.5);
    expect(changePct(0, 3)).toBeNull();
    expect(changePct(4.8, 5.1)).toBe(6.3);
    expect(changePct(5.1, 4.8)).toBe(-5.9);
  });
  it('n 日前（以前でいちばん近い記録）とくらべる', () => {
    const list = [W('2026-12-01', 5.4), W('2026-09-01', 5.0), W('2026-11-01', 5.2), W('2026-10-01', 5.1)];
    const c = weightChange(list, 30)!;
    expect(c.from.date).toBe('2026-11-01');
    expect(c.to.date).toBe('2026-12-01');
    expect(c.diff).toBe(0.2);
    expect(c.pct).toBe(3.8);
    const y = weightChange(list, 365)!;
    expect(y.from.date).toBe('2026-09-01');
    expect(y.pct).toBe(8);
    expect(weightChange([W('2026-12-01', 5)], 30)).toBeNull();
  });
  it('くらべる日より前がなければ 1 つ前の記録', () => {
    const c = weightChange([W('2026-11-25', 5), W('2026-12-01', 5.5)], 30)!;
    expect(c.from.date).toBe('2026-11-25');
    expect(c.pct).toBe(10);
  });
  it('1 か月で ±5% 以上は「変化が大きめ」', () => {
    expect(isBigChange(weightChange([W('2026-11-01', 5), W('2026-12-01', 5.3)], 30))).toBe(true);
    expect(isBigChange(weightChange([W('2026-11-01', 5), W('2026-12-01', 5.2)], 30))).toBe(false);
    expect(isBigChange(weightChange([W('2026-06-01', 5), W('2026-12-01', 5.5)], 365))).toBe(false);
  });
});

const care = (o: Partial<CareItem>): CareItem => ({ id: 'c', petId: 'p', kind: 'vaccine', title: '', last: '', every: { n: 1, unit: 'year' }, next: '', history: [], ...o });

describe('予定の次回日', () => {
  it('前回 + 間隔（年・か月・週・日）', () => {
    expect(nextDue(care({ last: '2026-04-10' }))).toBe('2027-04-10');
    expect(nextDue(care({ last: '2026-01-31', every: { n: 1, unit: 'month' } }))).toBe('2026-02-28');
    expect(nextDue(care({ last: '2026-12-01', every: { n: 2, unit: 'week' } }))).toBe('2026-12-15');
    expect(nextDue(care({ last: '2026-12-01', every: { n: 10, unit: 'day' } }))).toBe('2026-12-11');
  });
  it('手で決めた次回が優先。前回がない・くり返さないときは未定', () => {
    expect(nextDue(care({ last: '2026-04-10', next: '2026-12-20' }))).toBe('2026-12-20');
    expect(nextDue(care({ last: '' }))).toBeNull();
    expect(nextDue(care({ last: '2026-04-10', every: { n: 0, unit: 'day' } }))).toBeNull();
  });
  it('予防の時期（5〜12 月）の外なら、次の時期の始まりへ', () => {
    const s = { from: 5, to: 12 };
    expect(nextDue(care({ last: '2026-11-15', every: { n: 1, unit: 'month' }, season: s }))).toBe('2026-12-15');
    expect(nextDue(care({ last: '2026-12-15', every: { n: 1, unit: 'month' }, season: s }))).toBe('2027-05-01');
    expect(moveIntoSeason('2026-03-10', s)).toBe('2026-05-01');
    expect(inSeason(1, { from: 11, to: 2 })).toBe(true);
    expect(inSeason(6, { from: 11, to: 2 })).toBe(false);
    expect(moveIntoSeason('2026-06-10', { from: 11, to: 2 })).toBe('2026-11-01');
  });
  it('近さの状態', () => {
    expect(dueState('2026-12-01', '2026-12-03')).toEqual({ state: 'over', days: -2 });
    expect(dueState('2026-12-03', '2026-12-03')).toEqual({ state: 'today', days: 0 });
    expect(dueState('2026-12-10', '2026-12-03')).toEqual({ state: 'soon', days: 7 });
    expect(dueState('2026-12-11', '2026-12-03')).toEqual({ state: 'later', days: 8 });
    expect(dueState(null, '2026-12-03')).toEqual({ state: 'none', days: null });
  });
  it('済んだら前回を更新し、手の次回は消す。近い順に並ぶ', () => {
    const d = markDone(care({ last: '2025-12-01', next: '2026-12-01', history: ['2025-12-01'] }), '2026-12-03');
    expect(d.last).toBe('2026-12-03');
    expect(d.next).toBe('');
    expect(d.history).toEqual(['2026-12-03', '2025-12-01']);
    expect(nextDue(d)).toBe('2027-12-03');
    const u = upcoming([care({ id: 'a', last: '' }), care({ id: 'b', last: '2025-11-05' }), care({ id: 'c', next: '2026-12-20' })], '2026-12-03');
    expect(u.map((x) => x.item.id)).toEqual(['b', 'c', 'a']);
    expect(u[0].state).toBe('over');
  });
});

const C = (date: string, amount: number, cat: CostRec['cat'] = 'food', petId = 'p'): CostRec => ({ id: date + amount, petId, date, amount, cat });

describe('費用の集計', () => {
  const list = [C('2026-01-05', 3000), C('2026-01-20', 1200, 'treat'), C('2026-03-02', 15000, 'medical'), C('2026-03-10', 3000), C('2025-12-31', 9999), C('2026-03-11', 500, 'toilet', 'q')];
  it('月ごとと年の合計（ペットで絞り込み）', () => {
    const t = monthlyTotals(list, 2026);
    expect(t.months[0]).toBe(4200);
    expect(t.months[1]).toBe(0);
    expect(t.months[2]).toBe(18500);
    expect(t.total).toBe(22700);
    expect(monthlyTotals(list, 2026, 'p').total).toBe(22200);
    expect(monthlyTotals(list, 2025).total).toBe(9999);
  });
  it('カテゴリ別（多い順）・期間の合計', () => {
    expect(byCategory(list, '2026-03')).toEqual([
      { cat: 'medical', amount: 15000 },
      { cat: 'food', amount: 3000 },
      { cat: 'toilet', amount: 500 },
    ]);
    expect(byCategory(list, '2026', 'p')[0]).toEqual({ cat: 'medical', amount: 15000 });
    expect(periodTotal(list, '2026-01')).toBe(4200);
  });
  it('月の平均（記録のある最初の月から）', () => {
    expect(monthlyAverage(list, 2026, 3)).toBe(Math.round(22700 / 3));
    expect(monthlyAverage([], 2026, 3)).toBe(0);
  });
  it('年間の費用のシミュレーション', () => {
    const r = simulate({ food: 4000, trim: 36000 }, 10);
    expect(r.yearly).toBe(84000);
    expect(r.monthly).toBe(7000);
    expect(r.total).toBe(840000);
    expect(simulate({ food: -5 }).yearly).toBe(0);
    expect(simulate(SIM_PRESETS.smallDog).yearly).toBeGreaterThan(0);
  });
});

describe('お世話の連続日数', () => {
  const items = [
    { id: 'a', label: 'ごはん' },
    { id: 'b', label: '散歩' },
  ];
  it('全部済んだ日だけ数える。今日がまだなら昨日まで', () => {
    const days = { '2026-12-01': ['a', 'b'], '2026-12-02': ['a', 'b'], '2026-12-03': ['b', 'a'], '2026-12-04': ['a'] };
    expect(checkStreak(days, items, '2026-12-04')).toEqual({ current: 3, best: 3, todayDone: false });
    expect(checkStreak({ ...days, '2026-12-04': ['a', 'b'] }, items, '2026-12-04')).toEqual({ current: 4, best: 4, todayDone: true });
  });
  it('途切れたら 0 から。最長は残る', () => {
    const days = { '2026-11-01': ['a', 'b'], '2026-11-02': ['a', 'b'], '2026-11-03': ['a', 'b'], '2026-12-02': ['a', 'b'] };
    expect(checkStreak(days, items, '2026-12-04')).toEqual({ current: 0, best: 3, todayDone: false });
    expect(checkStreak(days, items, '2026-12-03').current).toBe(1);
    expect(checkStreak(undefined, items, '2026-12-03')).toEqual({ current: 0, best: 0, todayDone: false });
  });
  it('項目がなければ完了にならない', () => {
    expect(dayComplete(['a'], [])).toBe(false);
    expect(dayComplete(undefined, items)).toBe(false);
  });
});

describe('保存・バックアップ・CSV', () => {
  it('壊れたデータは落とし、知らない形は null', () => {
    expect(normalize({ version: 2, pets: [] })).toBeNull();
    expect(normalize('x')).toBeNull();
    const s = normalize({ version: 1, pets: [{ id: 'p', name: 'ポチ', species: 'dog' }, { name: 'no id' }], weights: [{ petId: 'p', date: '2026-12-01', kg: 5 }, { petId: 'zz', date: '2026-12-01', kg: 5 }, { petId: 'p', date: 'bad', kg: 5 }], costs: [], care: [], checks: { p: { '2026-12-01': ['food-am', 3] } } })!;
    expect(s.pets).toHaveLength(1);
    expect(s.pets[0].checks.length).toBeGreaterThan(0);
    expect(s.weights).toHaveLength(1);
    expect(s.current).toBe('p');
    expect(s.checks.p['2026-12-01']).toEqual(['food-am']);
  });
  it('書き出したバックアップをそのまま読み戻せる', () => {
    const s = { ...emptyStore(), pets: normalize({ version: 1, pets: [{ id: 'p', name: 'タマ', species: 'cat', birthday: '2020-05-05' }] })!.pets, current: 'p' };
    const back = parseBackup(backupJson(s));
    expect(typeof back).toBe('object');
    expect((back as typeof s).pets[0].name).toBe('タマ');
    expect(typeof parseBackup('{')).toBe('string');
    expect(typeof parseBackup('{"version":1}')).toBe('string');
  });
  it('CSV: BOM・引用・数式の無害化', () => {
    expect(csvCell('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(csvCell('a,b')).toBe('"a,b"');
    expect(csvCell(-5)).toBe('-5');
    expect(csvLines([['日付', '体重'], ['2026-12-01', 5]])).toBe('﻿日付,体重\r\n2026-12-01,5\r\n');
  });
});
