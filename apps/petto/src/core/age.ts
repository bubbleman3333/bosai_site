/**
 * 犬・猫の年齢を人間の年齢に換算する（目安）。
 * よく知られている換算表の考え方: はじめの 1 年で大きく育ち（小型犬・中型犬・猫は 15 歳ぶん、大型犬は 12 歳ぶん）、
 * 2 歳までにさらに数年ぶん、そのあとは 1 年ごとに一定の年数ずつ進む。体が大きい犬ほど、あとの進みが速い。
 * 犬種や個体差があるので、正確な値ではなく目安として表示する。
 */

export type Species = 'dog' | 'cat';
export type DogSize = 'small' | 'medium' | 'large' | 'giant';
/** 換算に使う区分 */
export type AgeKind = DogSize | 'cat';

export const KIND_LABEL: Record<AgeKind, string> = {
  small: '小型犬',
  medium: '中型犬',
  large: '大型犬',
  giant: '超大型犬',
  cat: '猫',
};

export const SIZE_HINT: Record<DogSize, string> = {
  small: '成犬で 10kg 未満（チワワ・トイプードル・ミニチュアダックスなど）',
  medium: '10〜25kg くらい（柴犬・コーギー・ビーグルなど）',
  large: '25〜40kg くらい（ゴールデン・ラブラドールなど）',
  giant: '40kg 以上（グレートデーン・セントバーナードなど）',
};

type Rule = { y1: number; y2: number; per: number };

/** 1 歳・2 歳のときの人間の年齢と、そのあと 1 年ごとに進む年数 */
export const RULES: Record<AgeKind, Rule> = {
  small: { y1: 15, y2: 24, per: 4 },
  medium: { y1: 15, y2: 24, per: 5 },
  large: { y1: 12, y2: 19, per: 7 },
  giant: { y1: 12, y2: 22, per: 8 },
  cat: { y1: 15, y2: 24, per: 4 },
};

/** 1 歳までの育ち方（月齢 → 1 歳のときを 1 とした割合） */
const FIRST_YEAR: [number, number][] = [
  [0, 0],
  [1, 1 / 15],
  [2, 3 / 15],
  [3, 5 / 15],
  [6, 9 / 15],
  [9, 13 / 15],
  [12, 1],
];

export const kindOf = (species: Species, size: DogSize): AgeKind => (species === 'cat' ? 'cat' : size);

/** 人間に換算した年齢（小数。表示は humanAge で切り捨て） */
export function humanAgeExact(kind: AgeKind, months: number): number {
  const r = RULES[kind];
  const mo = Math.max(0, months);
  if (mo <= 12) {
    for (let i = 1; i < FIRST_YEAR.length; i++) {
      const [m0, v0] = FIRST_YEAR[i - 1];
      const [m1, v1] = FIRST_YEAR[i];
      if (mo <= m1) return r.y1 * (v0 + ((v1 - v0) * (mo - m0)) / (m1 - m0));
    }
  }
  if (mo <= 24) return r.y1 + ((r.y2 - r.y1) * (mo - 12)) / 12;
  return r.y2 + (r.per * (mo - 24)) / 12;
}

/** 人間に換算した年齢（切り捨ての整数。「約 N 歳」） */
export function humanAge(kind: AgeKind, months: number): number {
  return Math.floor(humanAgeExact(kind, months) + 1e-9);
}

/** 早見表（1〜maxYears 歳） */
export function ageTable(maxYears = 20): { years: number; small: number; medium: number; large: number; giant: number; cat: number }[] {
  return Array.from({ length: maxYears }, (_, i) => {
    const m = (i + 1) * 12;
    return { years: i + 1, small: humanAge('small', m), medium: humanAge('medium', m), large: humanAge('large', m), giant: humanAge('giant', m), cat: humanAge('cat', m) };
  });
}

export type Stage = 'young' | 'adult' | 'senior' | 'highSenior';

/** ライフステージの区切り（月齢）。子ども期の終わり・シニアの始まり・ハイシニアの始まり */
export const STAGE_START: Record<AgeKind, { adult: number; senior: number; highSenior: number }> = {
  small: { adult: 12, senior: 7 * 12, highSenior: 11 * 12 },
  medium: { adult: 12, senior: 7 * 12, highSenior: 10 * 12 },
  large: { adult: 18, senior: 6 * 12, highSenior: 9 * 12 },
  giant: { adult: 24, senior: 5 * 12, highSenior: 8 * 12 },
  cat: { adult: 12, senior: 7 * 12, highSenior: 11 * 12 },
};

export function stageOf(kind: AgeKind, months: number): Stage {
  const s = STAGE_START[kind];
  if (months < s.adult) return 'young';
  if (months < s.senior) return 'adult';
  if (months < s.highSenior) return 'senior';
  return 'highSenior';
}

export function stageLabel(kind: AgeKind, stage: Stage): string {
  const cat = kind === 'cat';
  return { young: cat ? '子猫期' : '子犬期', adult: cat ? '成猫期' : '成犬期', senior: 'シニア期', highSenior: 'ハイシニア期' }[stage];
}

export const STAGE_NOTE: Record<Stage, string> = {
  young: '体がどんどん大きくなる時期。ワクチンや社会化、成長期用のごはんの時期です。',
  adult: '体が完成して安定する時期。太りすぎに気をつけ、年に 1 回は健康診断を。',
  senior: '少しずつ体の変化が出てくる時期。半年に 1 回の健康診断や、ごはん・運動の見直しの目安に。',
  highSenior: '無理のない暮らしを考える時期。食欲・水を飲む量・歩き方などの変化は早めに獣医師に相談を。',
};

/** 区分ごとのシニアの始まり（歳） */
export const seniorFromYears = (kind: AgeKind) => STAGE_START[kind].senior / 12;
