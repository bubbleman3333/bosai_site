/**
 * 体脂肪率の推定と腹囲。いずれも推定式で、体組成計や医療機関での測定値とは一致しない。
 */
import { isNum, type Sex } from './body.ts';

/** アメリカ海軍の周囲長法（cm）。男性: 腹囲・首、女性: 腹囲・腰（ヒップ）・首 */
export function navyBodyFat(sex: Sex, heightCm: number, waistCm: number, neckCm: number, hipCm?: number): number | null {
  if (![heightCm, waistCm, neckCm].every(isNum)) return null;
  let v: number;
  if (sex === 'm') {
    if (waistCm <= neckCm) return null;
    v = 495 / (1.0324 - 0.19077 * Math.log10(waistCm - neckCm) + 0.15456 * Math.log10(heightCm)) - 450;
  } else {
    if (!isNum(hipCm) || waistCm + hipCm <= neckCm) return null;
    v = 495 / (1.29579 - 0.35004 * Math.log10(waistCm + hipCm - neckCm) + 0.221 * Math.log10(heightCm)) - 450;
  }
  return isNum(v) && v > 0 && v < 75 ? v : null;
}

/** BMI から推定する式（Deurenberg ら, 1991。成人） */
export function deurenbergBodyFat(sex: Sex, bmiValue: number, age: number): number | null {
  if (![bmiValue, age].every(isNum) || age < 18) return null;
  const v = 1.2 * bmiValue + 0.23 * age - 10.8 * (sex === 'm' ? 1 : 0) - 5.4;
  return v > 0 ? v : null;
}

/** 体脂肪量・除脂肪量 */
export function fatMass(weightKg: number, pct: number) {
  const fat = (weightKg * pct) / 100;
  return { fat, lean: weightKg - fat };
}

/** 体脂肪率の目安（医学的な統一基準ではない。要確認）: 男性 25% 以上・女性 30% 以上を「多め」とすることが多い */
export const FAT_HIGH: Record<Sex, number> = { m: 25, f: 30 };

export function fatLevel(sex: Sex, pct: number): 'high' | 'normal' {
  return pct >= FAT_HIGH[sex] ? 'high' : 'normal';
}

/** メタボリックシンドロームの診断基準（2005 年、日本内科学会など 8 学会）の腹囲: 男性 85 cm 以上・女性 90 cm 以上 */
export const WAIST_LIMIT: Record<Sex, number> = { m: 85, f: 90 };

export const waistOver = (sex: Sex, waistCm: number) => waistCm >= WAIST_LIMIT[sex];

/** ウエスト身長比（腹囲 ÷ 身長）。0.5 以上で注意とする研究が多い（目安） */
export const waistToHeight = (waistCm: number, heightCm: number) => waistCm / heightCm;
