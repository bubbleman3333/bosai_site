/**
 * ごはんの量の計算（目安）。
 * 安静時のエネルギー（RER）= 70 × 体重(kg)^0.75 kcal。1 日に必要なエネルギー（DER）= RER × 生活の段階ごとの係数。
 * 係数は獣医学の教科書などで広く使われている一般的な目安。パッケージの表示と獣医師の指示を優先する。
 */
import type { Species } from './age.ts';

export type Factor = { id: string; species: Species; label: string; value: number; note?: string };

export const FACTORS: Factor[] = [
  { id: 'puppy4', species: 'dog', label: '子犬（生後 4 か月まで）', value: 3.0 },
  { id: 'puppy12', species: 'dog', label: '子犬（生後 4 か月〜1 歳）', value: 2.0 },
  { id: 'dogNeutered', species: 'dog', label: '成犬（避妊・去勢済み）', value: 1.6 },
  { id: 'dogIntact', species: 'dog', label: '成犬（避妊・去勢していない）', value: 1.8 },
  { id: 'dogSenior', species: 'dog', label: 'シニア犬・運動が少なめ', value: 1.4 },
  { id: 'dogLight', species: 'dog', label: '太りやすい・肥満ぎみ', value: 1.4 },
  { id: 'dogDiet', species: 'dog', label: '減量中（目標体重で計算）', value: 1.0 },
  { id: 'dogActive', species: 'dog', label: 'よく運動する・使役犬', value: 2.0, note: '運動量によって 2〜5 倍と幅があります' },
  { id: 'kitten', species: 'cat', label: '子猫（〜1 歳）', value: 2.5 },
  { id: 'catNeutered', species: 'cat', label: '成猫（避妊・去勢済み）', value: 1.2 },
  { id: 'catIntact', species: 'cat', label: '成猫（避妊・去勢していない）', value: 1.4 },
  { id: 'catSenior', species: 'cat', label: 'シニア猫', value: 1.1, note: '体重が落ちてきた高齢猫は 1.1〜1.6 倍のことも' },
  { id: 'catLight', species: 'cat', label: '太りやすい・室内で運動少なめ', value: 1.0 },
  { id: 'catDiet', species: 'cat', label: '減量中（目標体重で計算）', value: 0.8 },
  { id: 'catActive', species: 'cat', label: '活発・よく遊ぶ', value: 1.6 },
];

export const factorsFor = (sp: Species) => FACTORS.filter((f) => f.species === sp);
export const factorById = (id: string) => FACTORS.find((f) => f.id === id);

/** 年齢・避妊去勢から、はじめに選んでおく係数 */
export function defaultFactorId(sp: Species, months: number | null, neutered: boolean, senior = false): string {
  if (sp === 'cat') {
    if (months !== null && months < 12) return 'kitten';
    if (senior) return 'catSenior';
    return neutered ? 'catNeutered' : 'catIntact';
  }
  if (months !== null && months < 4) return 'puppy4';
  if (months !== null && months < 12) return 'puppy12';
  if (senior) return 'dogSenior';
  return neutered ? 'dogNeutered' : 'dogIntact';
}

const r1 = (n: number) => Math.round(n * 10) / 10;

/** 安静時のエネルギー（kcal/日）RER = 70 × 体重^0.75 */
export function rer(kg: number): number {
  if (!(kg > 0)) return 0;
  return 70 * Math.pow(kg, 0.75);
}

/** 1 日に必要なエネルギー（kcal/日）= RER × 係数 */
export function der(kg: number, factor: number): number {
  if (!(factor > 0)) return 0;
  return rer(kg) * factor;
}

/** おやつの上限の目安（1 日のエネルギーの 10%） */
export const TREAT_RATE = 0.1;
export const treatLimit = (derKcal: number) => derKcal * TREAT_RATE;

/** kcal/kg → kcal/100g */
export const per100g = (value: number, unit: '100g' | 'kg') => (unit === 'kg' ? value / 10 : value);

/** その kcal ぶんのフードのグラム数 */
export function gramsFor(kcal: number, kcalPer100g: number): number {
  if (!(kcalPer100g > 0) || !(kcal > 0)) return 0;
  return (kcal / kcalPer100g) * 100;
}

export type FoodResult = {
  rer: number;
  der: number;
  treatLimit: number;
  /** おやつを引いた、フードで食べるエネルギー */
  foodKcal: number;
  /** 1 日のフードの量（g） */
  perDay: number;
  /** 1 回の量（g） */
  perMeal: number;
  times: number;
  /** おやつが上限をこえているか */
  treatOver: boolean;
  /** 計量カップ（杯）。gramsPerCup が 0 なら null */
  cups: number | null;
};

/**
 * ごはんの量。kg: 体重（減量中は目標体重）、factor: 係数、kcal100: フードの kcal/100g、times: 1 日の回数、
 * treatKcal: その日のおやつ（kcal）、gramsPerCup: 計量カップ 1 杯のグラム数。
 */
export function foodPlan(o: { kg: number; factor: number; kcal100: number; times: number; treatKcal?: number; gramsPerCup?: number }): FoodResult {
  const R = rer(o.kg);
  const D = der(o.kg, o.factor);
  const limit = treatLimit(D);
  const treat = Math.max(0, o.treatKcal ?? 0);
  const foodKcal = Math.max(0, D - treat);
  const perDay = gramsFor(foodKcal, o.kcal100);
  const times = Math.max(1, Math.floor(o.times || 1));
  const cup = o.gramsPerCup ?? 0;
  return {
    rer: Math.round(R),
    der: Math.round(D),
    treatLimit: Math.round(limit),
    foodKcal: Math.round(foodKcal),
    perDay: r1(perDay),
    perMeal: r1(perDay / times),
    times,
    treatOver: treat > limit + 1e-9 && D > 0,
    cups: cup > 0 ? Math.round((perDay / cup) * 100) / 100 : null,
  };
}

/** 計量カップ（200mL）1 杯のドライフードの重さの目安（g）。粒の大きさ・形で変わる */
export const DEFAULT_GRAMS_PER_CUP = 90;

/** 早見表: 体重ごとの 1 日の必要エネルギー */
export function energyTable(sp: Species, weights: number[], factorIds: string[]): { kg: number; rer: number; values: number[] }[] {
  const fs = factorIds.map((id) => factorById(id)!).filter((f) => f && f.species === sp);
  return weights.map((kg) => ({ kg, rer: Math.round(rer(kg)), values: fs.map((f) => Math.round(der(kg, f.value))) }));
}
