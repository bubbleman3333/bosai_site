/**
 * 体格の計算（BMI・適正体重・肥満度・子どもの指数）。DOM に触れない純粋関数。
 * 区分・出典は src/data/sources.ts と画面の説明にも書いている。
 */
export type Sex = 'm' | 'f';

export const round = (x: number, d = 1) => {
  const p = 10 ** d;
  return Math.round((x + Number.EPSILON) * p) / p;
};

export const isNum = (x: unknown): x is number => typeof x === 'number' && Number.isFinite(x);

/** BMI = 体重(kg) ÷ 身長(m)² */
export function bmi(heightCm: number, weightKg: number): number {
  const m = heightCm / 100;
  return weightKg / (m * m);
}

/** BMI が x になる体重（kg） */
export const weightAtBmi = (heightCm: number, x: number) => x * (heightCm / 100) ** 2;

export type Level = 'low' | 'normal' | 'high' | 'veryhigh';
export type Band = { label: string; min: number; max: number; level: Level };

/** 日本肥満学会「肥満症診療ガイドライン 2022」の肥満度分類（成人） */
export const JASSO_BANDS: Band[] = [
  { label: '低体重', min: 0, max: 18.5, level: 'low' },
  { label: '普通体重', min: 18.5, max: 25, level: 'normal' },
  { label: '肥満（1度）', min: 25, max: 30, level: 'high' },
  { label: '肥満（2度）', min: 30, max: 35, level: 'high' },
  { label: '肥満（3度）', min: 35, max: 40, level: 'veryhigh' },
  { label: '肥満（4度）', min: 40, max: Infinity, level: 'veryhigh' },
];

/** WHO の分類（成人） */
export const WHO_BANDS: Band[] = [
  { label: '低体重（Underweight）', min: 0, max: 18.5, level: 'low' },
  { label: '普通（Normal weight）', min: 18.5, max: 25, level: 'normal' },
  { label: '過体重（Pre-obesity）', min: 25, max: 30, level: 'high' },
  { label: '肥満 I 度（Obesity class I）', min: 30, max: 35, level: 'high' },
  { label: '肥満 II 度（Obesity class II）', min: 35, max: 40, level: 'veryhigh' },
  { label: '肥満 III 度（Obesity class III）', min: 40, max: Infinity, level: 'veryhigh' },
];

/** min 以上 max 未満 */
export const bandOf = (bands: Band[], x: number): Band => bands.find((b) => x >= b.min && x < b.max) ?? bands[bands.length - 1];

/**
 * 「日本人の食事摂取基準（2020 年版・2025 年版）」の目標とする BMI の範囲（18 歳以上）。
 * 総死亡率が低い範囲などから決められた、エネルギー収支の目安。
 */
export function targetBmiRange(age: number): { min: number; max: number; label: string } | null {
  if (!isNum(age) || age < 18) return null;
  if (age < 50) return { min: 18.5, max: 24.9, label: '18〜49 歳' };
  if (age < 65) return { min: 20.0, max: 24.9, label: '50〜64 歳' };
  if (age < 75) return { min: 21.5, max: 24.9, label: '65〜74 歳' };
  return { min: 21.5, max: 24.9, label: '75 歳以上' };
}

/** 適正体重（標準体重）= 身長(m)² × 22。いわゆる美容体重は BMI 20（医学的な基準ではない） */
export function idealWeights(heightCm: number) {
  return {
    standard: weightAtBmi(heightCm, 22),
    beauty: weightAtBmi(heightCm, 20),
    normalMin: weightAtBmi(heightCm, 18.5),
    normalMax: weightAtBmi(heightCm, 25),
  };
}

/** 肥満度（%）=（実測体重 − 標準体重）÷ 標準体重 × 100 */
export const obesityDegree = (weight: number, standard: number) => ((weight - standard) / standard) * 100;

/* ---------------- 子ども ---------------- */

/** カウプ指数 = 体重(g) ÷ 身長(cm)² × 10（= BMI と同じ値）。乳幼児（生後 3 か月〜5 歳ごろ） */
export const kaup = (heightCm: number, weightKg: number) => ((weightKg * 1000) / (heightCm * heightCm)) * 10;

/** ローレル指数 = 体重(kg) ÷ 身長(cm)³ × 10⁷。学童（小学生・中学生） */
export const rohrer = (heightCm: number, weightKg: number) => (weightKg / heightCm ** 3) * 1e7;

/** カウプ指数のよく使われる判定（文献・年齢で基準が異なる。要確認） */
export const KAUP_BANDS: Band[] = [
  { label: 'やせすぎ', min: 0, max: 13, level: 'low' },
  { label: 'やせぎみ', min: 13, max: 15, level: 'low' },
  { label: 'ふつう', min: 15, max: 18, level: 'normal' },
  { label: '太りぎみ', min: 18, max: 20, level: 'high' },
  { label: '太りすぎ', min: 20, max: Infinity, level: 'veryhigh' },
];

/** ローレル指数のよく使われる判定（要確認） */
export const ROHRER_BANDS: Band[] = [
  { label: 'やせすぎ', min: 0, max: 100, level: 'low' },
  { label: 'やせぎみ', min: 100, max: 115, level: 'low' },
  { label: 'ふつう', min: 115, max: 145, level: 'normal' },
  { label: '太りぎみ', min: 145, max: 160, level: 'high' },
  { label: '太りすぎ', min: 160, max: Infinity, level: 'veryhigh' },
];

/**
 * 学校保健で使う性別・年齢別・身長別標準体重の係数（標準体重 = a × 身長(cm) − b）。5〜17 歳。
 * 日本学校保健会「児童生徒等の健康診断マニュアル」に載る係数として広く引用される値。要確認（原典で確認してください）。
 */
export const SCHOOL_COEF: Record<Sex, Record<number, [number, number]>> = {
  m: {
    5: [0.386, 23.699], 6: [0.461, 32.382], 7: [0.513, 38.878], 8: [0.592, 48.804], 9: [0.687, 61.39], 10: [0.752, 70.461], 11: [0.782, 75.106],
    12: [0.783, 75.642], 13: [0.815, 81.348], 14: [0.832, 83.695], 15: [0.766, 70.989], 16: [0.656, 51.822], 17: [0.672, 53.642],
  },
  f: {
    5: [0.377, 22.75], 6: [0.458, 32.079], 7: [0.508, 38.367], 8: [0.561, 45.006], 9: [0.652, 56.992], 10: [0.73, 68.091], 11: [0.803, 78.846],
    12: [0.796, 76.934], 13: [0.655, 54.234], 14: [0.594, 43.264], 15: [0.56, 37.002], 16: [0.578, 39.057], 17: [0.598, 42.339],
  },
};

export function schoolStandardWeight(sex: Sex, ageYears: number, heightCm: number): number | null {
  const c = SCHOOL_COEF[sex][Math.floor(ageYears)];
  if (!c) return null;
  const w = c[0] * heightCm - c[1];
  return w > 0 ? w : null;
}

/** 学校保健の肥満度の判定（+20% 以上で肥満傾向、−20% 以下でやせ傾向） */
export function schoolObesityLabel(deg: number): { label: string; level: Level } {
  if (deg >= 50) return { label: '高度肥満', level: 'veryhigh' };
  if (deg >= 30) return { label: '中等度肥満', level: 'high' };
  if (deg >= 20) return { label: '軽度肥満', level: 'high' };
  if (deg > -20) return { label: 'ふつう', level: 'normal' };
  if (deg > -30) return { label: 'やせ', level: 'low' };
  return { label: '高度やせ', level: 'low' };
}

export type ChildMode = 'too-young' | 'kaup' | 'rohrer' | 'adult';

/** 年齢でどの指標を使うかを切り替える（3 か月未満は対象外、6 歳未満はカウプ、18 歳未満はローレル、18 歳以上は BMI） */
export function childMode(ageYears: number): ChildMode {
  if (ageYears < 0.25) return 'too-young';
  if (ageYears < 6) return 'kaup';
  if (ageYears < 18) return 'rohrer';
  return 'adult';
}

/** 入力の範囲（はみ出したら計算しない） */
export const LIMITS = {
  height: { min: 40, max: 250 },
  weight: { min: 2, max: 300 },
  age: { min: 0, max: 120 },
};

export const inRange = (x: number | null | undefined, r: { min: number; max: number }): x is number => isNum(x) && x >= r.min && x <= r.max;
