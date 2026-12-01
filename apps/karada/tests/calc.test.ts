import { describe, expect, it } from 'vitest';
import {
  JASSO_BANDS,
  WHO_BANDS,
  bandOf,
  bmi,
  childMode,
  idealWeights,
  kaup,
  obesityDegree,
  rohrer,
  round,
  schoolObesityLabel,
  schoolStandardWeight,
  targetBmiRange,
  KAUP_BANDS,
  ROHRER_BANDS,
} from '../src/lib/body.ts';
import { bmrAll, bmrHarrisBenedict, bmrMifflin, bmrNihn, bmrStandard, bmrStandardValue, dailyKcalForDays, eer, palValue, weightPlan } from '../src/lib/energy.ts';
import { distanceToSteps, exerciseKcal, exerciseNetKcal, minutesFor, PACES, stepsToKcal, strideCm } from '../src/lib/activity.ts';
import { deurenbergBodyFat, fatLevel, navyBodyFat, waistOver } from '../src/lib/fat.ts';
import { bedtimes, hhmm, parseHhmm, sleepDuration, wakeTimes, water } from '../src/lib/daily.ts';
import { ACTIVITIES } from '../src/data/mets.ts';

describe('BMI・適正体重', () => {
  it('既知の値: 170 cm・65 kg → 22.5、160 cm・50 kg → 19.5', () => {
    expect(round(bmi(170, 65), 1)).toBe(22.5);
    expect(round(bmi(160, 50), 1)).toBe(19.5);
    expect(round(bmi(180, 100), 1)).toBe(30.9);
  });

  it('日本肥満学会の区分の境界（以上・未満）', () => {
    expect(bandOf(JASSO_BANDS, 18.49).label).toBe('低体重');
    expect(bandOf(JASSO_BANDS, 18.5).label).toBe('普通体重');
    expect(bandOf(JASSO_BANDS, 24.99).label).toBe('普通体重');
    expect(bandOf(JASSO_BANDS, 25).label).toBe('肥満（1度）');
    expect(bandOf(JASSO_BANDS, 30).label).toBe('肥満（2度）');
    expect(bandOf(JASSO_BANDS, 35).label).toBe('肥満（3度）');
    expect(bandOf(JASSO_BANDS, 40).label).toBe('肥満（4度）');
    expect(bandOf(JASSO_BANDS, 80).label).toBe('肥満（4度）');
  });

  it('WHO では 25〜30 は過体重、30 から肥満', () => {
    expect(bandOf(WHO_BANDS, 27).label).toContain('過体重');
    expect(bandOf(WHO_BANDS, 30).label).toContain('肥満 I 度');
    expect(bandOf(JASSO_BANDS, 27).label).toBe('肥満（1度）');
  });

  it('標準体重 = 身長² × 22、美容体重は BMI 20、普通体重の範囲', () => {
    const w = idealWeights(170);
    expect(round(w.standard, 1)).toBe(63.6);
    expect(round(w.beauty, 1)).toBe(57.8);
    expect(round(w.normalMin, 1)).toBe(53.5);
    expect(w.normalMax).toBeCloseTo(72.25, 6);
    expect(round(obesityDegree(70, 63.58), 1)).toBe(10.1);
  });

  it('目標とする BMI は年齢で切り替わる', () => {
    expect(targetBmiRange(17)).toBeNull();
    expect(targetBmiRange(18)).toMatchObject({ min: 18.5, max: 24.9 });
    expect(targetBmiRange(49)).toMatchObject({ min: 18.5 });
    expect(targetBmiRange(50)).toMatchObject({ min: 20 });
    expect(targetBmiRange(65)).toMatchObject({ min: 21.5 });
    expect(targetBmiRange(80)).toMatchObject({ min: 21.5 });
  });
});

describe('子どもの指数', () => {
  it('年齢で指標を切り替える', () => {
    expect(childMode(0.1)).toBe('too-young');
    expect(childMode(0.25)).toBe('kaup');
    expect(childMode(5.9)).toBe('kaup');
    expect(childMode(6)).toBe('rohrer');
    expect(childMode(17.9)).toBe('rohrer');
    expect(childMode(18)).toBe('adult');
  });

  it('カウプ指数（= BMI と同じ値）とローレル指数の既知値', () => {
    expect(round(kaup(80, 10), 1)).toBe(15.6);
    expect(round(kaup(80, 10), 6)).toBe(round(bmi(80, 10), 6));
    expect(round(rohrer(130, 27), 0)).toBe(123);
    expect(bandOf(KAUP_BANDS, 15.6).label).toBe('ふつう');
    expect(bandOf(KAUP_BANDS, 20).label).toBe('太りすぎ');
    expect(bandOf(ROHRER_BANDS, 123).label).toBe('ふつう');
    expect(bandOf(ROHRER_BANDS, 160).label).toBe('太りすぎ');
    expect(bandOf(ROHRER_BANDS, 99.9).label).toBe('やせすぎ');
  });

  it('学校保健の標準体重（性別・年齢で係数が変わる）と肥満度の判定', () => {
    // 10 歳男子 140 cm: 0.752 × 140 − 70.461 = 34.819
    expect(round(schoolStandardWeight('m', 10, 140)!, 2)).toBe(34.82);
    // 10 歳女子 140 cm: 0.730 × 140 − 68.091 = 34.109
    expect(round(schoolStandardWeight('f', 10, 140)!, 2)).toBe(34.11);
    expect(schoolStandardWeight('m', 4, 100)).toBeNull();
    expect(schoolStandardWeight('m', 18, 170)).toBeNull();
    expect(schoolObesityLabel(19.9).label).toBe('ふつう');
    expect(schoolObesityLabel(20).label).toBe('軽度肥満');
    expect(schoolObesityLabel(30).label).toBe('中等度肥満');
    expect(schoolObesityLabel(50).label).toBe('高度肥満');
    expect(schoolObesityLabel(-20).label).toBe('やせ');
    expect(schoolObesityLabel(-30).label).toBe('高度やせ');
  });
});

describe('基礎代謝・必要カロリー', () => {
  const man = { sex: 'm' as const, age: 30, heightCm: 170, weightKg: 65 };
  const woman = { sex: 'f' as const, age: 30, heightCm: 158, weightKg: 52 };

  it('国立健康・栄養研究所の式', () => {
    // (0.0481×65 + 0.0234×170 − 0.0138×30 − 0.4235) × 1000 / 4.186 = 6.267 × 1000 / 4.186 = 1,497.1
    expect(round(bmrNihn(man), 1)).toBe(1497.1);
    expect(round(bmrNihn(woman), 1)).toBe(1149.9);
  });

  it('ハリス・ベネディクトとミフリン', () => {
    expect(round(bmrHarrisBenedict(man), 2)).toBe(1607.42);
    expect(round(bmrHarrisBenedict(woman), 2)).toBe(1304.12);
    expect(bmrMifflin(man)).toBe(1567.5);
    expect(bmrMifflin(woman)).toBe(1196.5);
  });

  it('基礎代謝基準値 × 体重（年齢・性別で切り替え）', () => {
    expect(bmrStandardValue('m', 29)).toBe(23.7);
    expect(bmrStandardValue('m', 30)).toBe(22.5);
    expect(bmrStandardValue('f', 30)).toBe(21.9);
    expect(bmrStandardValue('f', 75)).toBe(20.7);
    expect(bmrStandardValue('m', 0.5)).toBeNull();
    expect(round(bmrStandard(man)!, 1)).toBe(1462.5);
    expect(bmrAll(man).map((r) => r.id)).toEqual(['nihn', 'std', 'hb', 'mifflin']);
  });

  it('身体活動レベルは年齢で変わり、推定エネルギー必要量 = 基礎代謝 × PAL + 付加量', () => {
    expect(palValue(17, 2)).toBeNull();
    expect(palValue(30, 1)).toBe(1.5);
    expect(palValue(30, 2)).toBe(1.75);
    expect(palValue(30, 3)).toBe(2.0);
    expect(palValue(70, 2)).toBe(1.7);
    expect(palValue(80, 3)).toBeNull();
    expect(eer(1462.5, 1.75)).toBeCloseTo(2559.4, 1);
    expect(eer(1200, 1.5, 250)).toBe(2050);
  });
});

describe('目標体重までの期間', () => {
  it('5 kg を 1 日 300 kcal → 120 日', () => {
    const p = weightPlan({ heightCm: 170, weightKg: 70, targetKg: 65, dailyKcal: 300 })!;
    expect(p.totalKcal).toBe(36000);
    expect(p.days).toBe(120);
    expect(p.warnings).toEqual([]);
  });

  it('無理な計画には警告（低体重・急なペース・基礎代謝を下回る）', () => {
    const p = weightPlan({ heightCm: 160, weightKg: 50, targetKg: 44, dailyKcal: 1200, eerKcal: 1800, bmrKcal: 1150 })!;
    const t = p.warnings.map((w) => w.text).join('\n');
    expect(t).toContain('低体重');
    expect(t).toContain('急すぎ');
    expect(t).toContain('基礎代謝');
    expect(p.warnings.every((w) => w.level === 'danger')).toBe(true);
    const q = weightPlan({ heightCm: 170, weightKg: 80, targetKg: 75, dailyKcal: 600 })!;
    expect(q.warnings.map((w) => w.level)).toEqual(['caution']);
  });

  it('入力が足りないときは null、目標日から 1 日の差を逆算', () => {
    expect(weightPlan({ heightCm: 170, weightKg: 70, targetKg: 65, dailyKcal: 0 })).toBeNull();
    expect(dailyKcalForDays(3, 90)).toBe(240);
    expect(dailyKcalForDays(3, 0)).toBeNull();
  });
});

describe('運動・歩数', () => {
  it('1.05 × METs × 時間 × 体重', () => {
    expect(exerciseKcal(3.5, 60, 60)).toBeCloseTo(220.5, 5);
    expect(exerciseNetKcal(3.5, 60, 60)).toBeCloseTo(157.5, 5);
    expect(round(minutesFor(220.5, 3.5, 60), 3)).toBe(60);
  });

  it('歩数 → 距離・時間・kcal', () => {
    expect(strideCm(170)).toBe(76.5);
    const r = stepsToKcal(10000, 170, 60, PACES.find((p) => p.id === 'normal')!)!;
    expect(round(r.distanceKm, 2)).toBe(7.65);
    expect(round(r.minutes, 1)).toBe(114.8);
    expect(round(r.kcal, 0)).toBe(361);
    expect(stepsToKcal(0, 170, 60, PACES[0])).toBeNull();
    expect(distanceToSteps(1, 70)).toBe(1429);
  });

  it('METs 表: id が重複せず、値は 1〜15 の範囲', () => {
    expect(new Set(ACTIVITIES.map((a) => a.id)).size).toBe(ACTIVITIES.length);
    for (const a of ACTIVITIES) expect(a.mets).toBeGreaterThanOrEqual(1);
    for (const a of ACTIVITIES) expect(a.mets).toBeLessThan(15);
  });
});

describe('体脂肪率・腹囲', () => {
  it('海軍式の既知値（男性 178 cm・腹囲 86・首 38 → 約 17.2%）', () => {
    expect(round(navyBodyFat('m', 178, 86, 38)!, 1)).toBe(17.2);
    expect(round(navyBodyFat('f', 165, 75, 33, 98)!, 1)).toBe(28.4);
    expect(navyBodyFat('m', 170, 30, 38)).toBeNull();
    expect(navyBodyFat('f', 165, 75, 33)).toBeNull();
  });

  it('BMI からの推定（Deurenberg）', () => {
    expect(round(deurenbergBodyFat('m', 22.5, 30)!, 1)).toBe(17.7);
    expect(round(deurenbergBodyFat('f', 22.5, 30)!, 1)).toBe(28.5);
    expect(deurenbergBodyFat('m', 22, 15)).toBeNull();
  });

  it('腹囲の基準は男性 85・女性 90、体脂肪率の目安は性別で切り替え', () => {
    expect(waistOver('m', 85)).toBe(true);
    expect(waistOver('m', 84.9)).toBe(false);
    expect(waistOver('f', 89)).toBe(false);
    expect(waistOver('f', 90)).toBe(true);
    expect(fatLevel('m', 25)).toBe('high');
    expect(fatLevel('f', 25)).toBe('normal');
  });
});

describe('水分・睡眠', () => {
  it('水分: 体重 × 35 mL、飲み物は 1.2/2.5 の割合、汗の分を足す', () => {
    const w = water(60)!;
    expect(w.totalMl).toBe(2100);
    expect(w.drinkMl).toBeCloseTo(1008, 5);
    expect(w.cups).toBe(6);
    expect(water(60, 1)!.drinkMl).toBeCloseTo(1508, 5);
    expect(water(0)).toBeNull();
  });

  it('時刻の変換', () => {
    expect(hhmm(-30)).toBe('23:30');
    expect(hhmm(1440 + 65)).toBe('01:05');
    expect(parseHhmm('6:30')).toBe(390);
    expect(parseHhmm('24:00')).toBeNull();
    expect(parseHhmm('abc')).toBeNull();
  });

  it('起きる時刻から寝る時刻を逆算（6:30 起き、寝つき 15 分）', () => {
    expect(bedtimes(390).map((o) => o.time)).toEqual(['21:15', '22:45', '00:15']);
    expect(bedtimes(390, 0, [5]).map((o) => o.time)).toEqual(['23:00']);
    expect(wakeTimes(23 * 60, 15).map((o) => o.time)).toEqual(['05:15', '06:45', '08:15']);
    expect(sleepDuration(23 * 60 + 30, 6 * 60 + 15)).toBe(405);
    expect(sleepDuration(60, 60)).toBe(0);
  });
});
