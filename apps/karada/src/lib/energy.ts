/**
 * 基礎代謝・推定エネルギー必要量・目標体重までの期間。純粋関数。
 */
import { isNum, weightAtBmi, type Sex } from './body.ts';

export type BmrInput = { sex: Sex; age: number; heightCm: number; weightKg: number };

/** 国立健康・栄養研究所の式（Ganpule ら, 2007）。kcal/日 */
export function bmrNihn({ sex, age, heightCm, weightKg }: BmrInput): number {
  const c = sex === 'm' ? 0.4235 : 0.9708;
  return ((0.0481 * weightKg + 0.0234 * heightCm - 0.0138 * age - c) * 1000) / 4.186;
}

/** ハリス・ベネディクトの式（1919 年の原式）。kcal/日 */
export function bmrHarrisBenedict({ sex, age, heightCm, weightKg }: BmrInput): number {
  return sex === 'm' ? 66.47 + 13.75 * weightKg + 5.0 * heightCm - 6.76 * age : 655.1 + 9.56 * weightKg + 1.85 * heightCm - 4.68 * age;
}

/** ミフリン・セントジョーの式（1990）。kcal/日 */
export function bmrMifflin({ sex, age, heightCm, weightKg }: BmrInput): number {
  return 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'm' ? 5 : -161);
}

/**
 * 「日本人の食事摂取基準（2020 年版）」の基礎代謝基準値（kcal/kg 体重/日）。
 * 2025 年版も同じ値とされるが要確認。[年齢の下限, 男性, 女性]
 */
export const BMR_STANDARD: [number, number, number][] = [
  [1, 61.0, 59.7],
  [3, 54.8, 52.2],
  [6, 44.3, 41.9],
  [8, 40.8, 38.3],
  [10, 37.4, 34.8],
  [12, 31.0, 29.6],
  [15, 27.0, 25.3],
  [18, 23.7, 22.1],
  [30, 22.5, 21.9],
  [50, 21.8, 20.7],
  [65, 21.6, 20.7],
  [75, 21.5, 20.7],
];

export function bmrStandardValue(sex: Sex, age: number): number | null {
  if (!isNum(age) || age < 1) return null;
  let row = BMR_STANDARD[0];
  for (const r of BMR_STANDARD) if (age >= r[0]) row = r;
  return sex === 'm' ? row[1] : row[2];
}

/** 基礎代謝基準値 × 体重 */
export function bmrStandard(i: BmrInput): number | null {
  const v = bmrStandardValue(i.sex, i.age);
  return v === null ? null : v * i.weightKg;
}

export type BmrRow = { id: string; name: string; kcal: number; note: string };

export function bmrAll(i: BmrInput): BmrRow[] {
  const rows: BmrRow[] = [
    { id: 'nihn', name: '国立健康・栄養研究所の式', kcal: bmrNihn(i), note: '日本人のデータから作られた式' },
    { id: 'std', name: '基礎代謝基準値 × 体重', kcal: bmrStandard(i) ?? NaN, note: '食事摂取基準の方法。参照体位（標準的な体格）から大きく外れると誤差が大きい' },
    { id: 'hb', name: 'ハリス・ベネディクトの式', kcal: bmrHarrisBenedict(i), note: '欧米人のデータによる古い式。日本人では高めに出やすいといわれる' },
    { id: 'mifflin', name: 'ミフリン・セントジョーの式', kcal: bmrMifflin(i), note: '欧米で広く使われる式' },
  ];
  return rows.filter((r) => isNum(r.kcal) && r.kcal > 0);
}

export type Pal = 1 | 2 | 3;
export const PAL_LABEL: Record<Pal, string> = { 1: '低い（I）', 2: 'ふつう（II）', 3: '高い（III）' };
export const PAL_DESC: Record<Pal, string> = {
  1: '生活の大部分が座った姿勢で、静的な活動が中心',
  2: '座り仕事が中心だが、職場内での移動や立った作業・接客、通勤・買い物・家事、軽いスポーツのいずれかを含む',
  3: '移動や立った作業が多い仕事、または、スポーツなど余暇に活発な運動の習慣がある',
};

/**
 * 「日本人の食事摂取基準（2020 年版）」の身体活動レベル（18 歳以上）。[年齢の下限, I, II, III]
 * 75 歳以上の III は設定なし。2025 年版で見直された区分がある可能性があり要確認。
 */
export const PAL_TABLE: [number, number, number, number | null][] = [
  [18, 1.5, 1.75, 2.0],
  [30, 1.5, 1.75, 2.0],
  [50, 1.5, 1.75, 2.0],
  [65, 1.45, 1.7, 1.95],
  [75, 1.4, 1.65, null],
];

export function palValue(age: number, level: Pal): number | null {
  if (!isNum(age) || age < 18) return null;
  let row = PAL_TABLE[0];
  for (const r of PAL_TABLE) if (age >= r[0]) row = r;
  return row[level];
}

/** 妊娠・授乳中の付加量（kcal/日）。食事摂取基準 2020 年版 */
export const EXTRA = { none: 0, early: 50, mid: 250, late: 450, lactation: 350 } as const;
export type Extra = keyof typeof EXTRA;
export const EXTRA_LABEL: Record<Extra, string> = { none: 'なし', early: '妊娠初期（+50）', mid: '妊娠中期（+250）', late: '妊娠後期（+450）', lactation: '授乳中（+350）' };

/** 推定エネルギー必要量 = 基礎代謝量 × 身体活動レベル（+ 付加量） */
export function eer(bmrKcal: number, pal: number, extra = 0): number {
  return bmrKcal * pal + extra;
}

/** 体脂肪 1 kg のエネルギー（約 7,200 kcal として計算する慣用の値） */
export const KCAL_PER_KG = 7200;

export type PlanInput = {
  heightCm: number;
  weightKg: number;
  targetKg: number;
  /** 1 日あたりに減らす（増やす）kcal */
  dailyKcal: number;
  /** その人の推定エネルギー必要量と基礎代謝（警告用、任意） */
  eerKcal?: number;
  bmrKcal?: number;
};

export type Warning = { level: 'danger' | 'caution'; text: string };

export type Plan = {
  diffKg: number;
  totalKcal: number;
  days: number;
  weeks: number;
  perWeekKg: number;
  intakeKcal: number | null;
  targetBmi: number;
  warnings: Warning[];
};

/**
 * 目標体重までの期間の目安（計算上の値。体重の変化には水分や筋肉の増減も含まれ、実際には個人差が大きい）。
 * 無理な減量には警告を出す。
 */
export function weightPlan(p: PlanInput): Plan | null {
  const { heightCm, weightKg, targetKg, dailyKcal } = p;
  if (![heightCm, weightKg, targetKg, dailyKcal].every(isNum) || dailyKcal <= 0 || targetKg <= 0) return null;
  const diffKg = weightKg - targetKg;
  const totalKcal = Math.abs(diffKg) * KCAL_PER_KG;
  const days = Math.ceil(totalKcal / dailyKcal);
  const perWeekKg = (dailyKcal * 7) / KCAL_PER_KG;
  const targetBmi = targetKg / (heightCm / 100) ** 2;
  const losing = diffKg > 0;
  const intakeKcal = isNum(p.eerKcal) ? (losing ? p.eerKcal - dailyKcal : p.eerKcal + dailyKcal) : null;
  const warnings: Warning[] = [];
  if (losing && targetBmi < 18.5)
    warnings.push({ level: 'danger', text: `目標体重の BMI は ${targetBmi.toFixed(1)} で「低体重」（18.5 未満）です。やせすぎは健康を損なうおそれがあります。目標を見直し、気になる場合は医師に相談してください。` });
  if (losing && perWeekKg > weightKg * 0.01)
    warnings.push({ level: 'danger', text: `1 週間に約 ${perWeekKg.toFixed(1)} kg（体重の 1% 超）のペースは急すぎます。急な減量は筋肉の減少や体調不良、リバウンドの原因になりやすいとされます。1 日に減らす量を少なくしてください。` });
  else if (losing && dailyKcal > 500)
    warnings.push({ level: 'caution', text: '1 日 500 kcal を超えて減らすのは負担が大きくなりがちです。食事を減らしすぎず、運動と組み合わせてゆっくり進めるのがおすすめです。' });
  if (losing && intakeKcal !== null && isNum(p.bmrKcal) && intakeKcal < p.bmrKcal)
    warnings.push({ level: 'danger', text: `この計画だと 1 日の摂取量が約 ${Math.round(intakeKcal).toLocaleString('ja-JP')} kcal となり、基礎代謝（約 ${Math.round(p.bmrKcal).toLocaleString('ja-JP')} kcal）を下回ります。極端な食事制限は避けてください。` });
  if (!losing && diffKg !== 0 && targetBmi >= 25)
    warnings.push({ level: 'caution', text: `目標体重の BMI は ${targetBmi.toFixed(1)} で、日本肥満学会の基準では「肥満」にあたります。` });
  return { diffKg, totalKcal, days, weeks: days / 7, perWeekKg, intakeKcal, targetBmi, warnings };
}

/** 目標日から 1 日に必要な差（kcal） */
export function dailyKcalForDays(diffKg: number, days: number): number | null {
  if (!isNum(diffKg) || !isNum(days) || days <= 0) return null;
  return (Math.abs(diffKg) * KCAL_PER_KG) / days;
}

export { weightAtBmi };
