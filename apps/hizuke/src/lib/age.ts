/**
 * 年齢・学年・干支・星座。
 * - 満年齢: 誕生日を迎えた日に 1 つ増える（日常の数え方）。2 月 29 日生まれは、うるう年でない年は 3 月 1 日に増える
 *   （法律〈年齢計算ニ関スル法律〉では誕生日の前日の終わりに年をとる。学年の区切りはこちらに従う）
 * - 数え年: 生まれた年を 1 歳とし、元日ごとに 1 つ増える
 * - 学年: 4 月 2 日〜翌年 4 月 1 日生まれが同じ学年。満 6 歳になった翌日以後の最初の 4 月 1 日に小学校へ入学
 */
import { fromSerial, toSerial, isLeap, diffYMD } from './date.ts';
import { toWareki, yearWarekiLabel } from './wareki.ts';

export const STEMS = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
const STEM_READ = ['きのえ', 'きのと', 'ひのえ', 'ひのと', 'つちのえ', 'つちのと', 'かのえ', 'かのと', 'みずのえ', 'みずのと'];
export const BRANCHES = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
const BRANCH_READ = ['ね', 'うし', 'とら', 'う', 'たつ', 'み', 'うま', 'ひつじ', 'さる', 'とり', 'いぬ', 'い'];
const ANIMALS = ['ねずみ', 'うし', 'とら', 'うさぎ', 'たつ', 'へび', 'うま', 'ひつじ', 'さる', 'とり', 'いぬ', 'いのしし'];
const ANIMAL_EMOJI = ['🐭', '🐮', '🐯', '🐰', '🐲', '🐍', '🐴', '🐑', '🐵', '🐔', '🐶', '🐗'];

const mod = (a: number, n: number) => ((a % n) + n) % n;

/** 干支（その年の十二支と、十干十二支） */
export function eto(y: number) {
  const b = mod(y - 4, 12);
  const s = mod(y - 4, 10);
  return {
    branch: BRANCHES[b],
    animal: ANIMALS[b],
    emoji: ANIMAL_EMOJI[b],
    branchReading: BRANCH_READ[b],
    kanshi: STEMS[s] + BRANCHES[b],
    kanshiReading: STEM_READ[s] + BRANCH_READ[b],
    label: `${BRANCHES[b]}（${ANIMALS[b]}）`,
  };
}

const ZODIAC: Array<[number, number, string]> = [
  // [月, その月の何日まで, 星座]
  [1, 19, 'やぎ座'], [2, 18, 'みずがめ座'], [3, 20, 'うお座'], [4, 19, 'おひつじ座'], [5, 20, 'おうし座'], [6, 21, 'ふたご座'],
  [7, 22, 'かに座'], [8, 22, 'しし座'], [9, 22, 'おとめ座'], [10, 23, 'てんびん座'], [11, 22, 'さそり座'], [12, 21, 'いて座'],
];
const ZODIAC_NEXT = ['みずがめ座', 'うお座', 'おひつじ座', 'おうし座', 'ふたご座', 'かに座', 'しし座', 'おとめ座', 'てんびん座', 'さそり座', 'いて座', 'やぎ座'];

/** 星座（一般的な区切り。年によって 1 日ずれることがある） */
export function zodiac(m: number, d: number): string {
  const [, last, name] = ZODIAC[m - 1];
  return d <= last ? name : ZODIAC_NEXT[m - 1];
}

/** その年の誕生日（2/29 生まれは、うるう年でなければ 3/1） */
export function birthdayInYear(birth: number, y: number): number {
  const b = fromSerial(birth);
  if (b.m === 2 && b.d === 29 && !isLeap(y)) return toSerial(y, 3, 1);
  return toSerial(y, b.m, b.d);
}

/** 満年齢 */
export function ageOn(birth: number, on: number): number {
  const b = fromSerial(birth);
  const o = fromSerial(on);
  let age = o.y - b.y;
  if (on < birthdayInYear(birth, o.y)) age--;
  return age;
}

/** 数え年 */
export const kazoeAge = (birth: number, on: number) => fromSerial(on).y - fromSerial(birth).y + 1;

/** 次の誕生日（当日なら当日） */
export function nextBirthday(birth: number, on: number): { serial: number; days: number; age: number } {
  const o = fromSerial(on);
  let s = birthdayInYear(birth, o.y);
  if (s < on) s = birthdayInYear(birth, o.y + 1);
  return { serial: s, days: s - on, age: ageOn(birth, s) };
}

/** 学年の基準年度（4/2〜翌 4/1 生まれ → その 4/2 の年） */
export function birthFiscalYear(birth: number): number {
  const { y, m, d } = fromSerial(birth);
  return m > 4 || (m === 4 && d >= 2) ? y : y - 1;
}

/** 早生まれ（1/1〜4/1 生まれ） */
export function isHayaumare(birth: number): boolean {
  const { m, d } = fromSerial(birth);
  return m < 4 || (m === 4 && d === 1);
}

/** 日付の属する年度（4/1 始まり） */
export function schoolYearOf(on: number): number {
  const { y, m } = fromSerial(on);
  return m >= 4 ? y : y - 1;
}

export type Grade = { key: string; label: string; stage: 'preschool' | 'elementary' | 'junior' | 'high' | 'university' | 'adult' | 'unborn' };

/** index: 0=小1 */
export function gradeLabel(index: number): Grade {
  if (index < -6) return { key: 'unborn', label: 'まだ生まれていない、または 0 歳児クラス前', stage: 'unborn' };
  if (index < -3) return { key: `nursery${index + 6}`, label: `保育園 ${index + 6} 歳児クラス`, stage: 'preschool' };
  if (index === -3) return { key: 'k1', label: '年少（3 歳児クラス）', stage: 'preschool' };
  if (index === -2) return { key: 'k2', label: '年中（4 歳児クラス）', stage: 'preschool' };
  if (index === -1) return { key: 'k3', label: '年長（5 歳児クラス）', stage: 'preschool' };
  if (index <= 5) return { key: `e${index + 1}`, label: `小学 ${index + 1} 年生`, stage: 'elementary' };
  if (index <= 8) return { key: `j${index - 5}`, label: `中学 ${index - 5} 年生`, stage: 'junior' };
  if (index <= 11) return { key: `h${index - 8}`, label: `高校 ${index - 8} 年生`, stage: 'high' };
  if (index <= 15) return { key: `u${index - 11}`, label: `大学 ${index - 11} 年生（4 年制・ストレートの場合）`, stage: 'university' };
  return { key: 'adult', label: '社会人など（大学卒業後）', stage: 'adult' };
}

/** その日の学年（ストレートに進学した場合） */
export function gradeOn(birth: number, on: number): Grade {
  return gradeLabel(schoolYearOf(on) - (birthFiscalYear(birth) + 7));
}

/** 入学・卒業の年（4 月入学・3 月卒業。ストレートの場合） */
export function schoolMilestones(birth: number) {
  const e = birthFiscalYear(birth) + 7;
  const w = (y: number) => yearWarekiLabel(y).split('／').pop();
  const item = (label: string, y: number, month: 3 | 4) => ({ label, y, month, wareki: w(y), text: `${y}年（${w(y)}）${month}月` });
  return [
    item('幼稚園入園（3 年保育）', e - 3, 4),
    item('小学校入学', e, 4),
    item('小学校卒業', e + 6, 3),
    item('中学校入学', e + 6, 4),
    item('中学校卒業', e + 9, 3),
    item('高校入学', e + 9, 4),
    item('高校卒業', e + 12, 3),
    item('大学入学', e + 12, 4),
    item('大学卒業（4 年制）', e + 16, 3),
  ];
}

/** 長寿のお祝い（数え年で祝うのが伝統。還暦は満 60 歳） */
export const LONGEVITY: Array<{ age: number; name: string; reading: string; kazoe: boolean }> = [
  { age: 60, name: '還暦', reading: 'かんれき', kazoe: false },
  { age: 70, name: '古希', reading: 'こき', kazoe: true },
  { age: 77, name: '喜寿', reading: 'きじゅ', kazoe: true },
  { age: 80, name: '傘寿', reading: 'さんじゅ', kazoe: true },
  { age: 88, name: '米寿', reading: 'べいじゅ', kazoe: true },
  { age: 90, name: '卒寿', reading: 'そつじゅ', kazoe: true },
  { age: 99, name: '白寿', reading: 'はくじゅ', kazoe: true },
  { age: 100, name: '百寿', reading: 'ひゃくじゅ', kazoe: true },
];

/** 厄年（数え年）。男性 25・42・61、女性 19・33・37・61。前後が前厄・後厄 */
const YAKU = { male: [25, 42, 61], female: [19, 33, 37, 61] };
export function yakudoshi(kazoe: number): { male?: string; female?: string } {
  const f = (list: number[]) => {
    for (const a of list) {
      if (kazoe === a) return a === 42 || a === 33 ? '本厄（大厄）' : '本厄';
      if (kazoe === a - 1) return '前厄';
      if (kazoe === a + 1) return '後厄';
    }
    return undefined;
  };
  return { male: f(YAKU.male), female: f(YAKU.female) };
}

/** 年齢計算のまとめ */
export function ageSummary(birth: number, on: number) {
  const b = fromSerial(birth);
  const age = ageOn(birth, on);
  const ymd = diffYMD(birth, on);
  const next = nextBirthday(birth, on);
  const kazoe = kazoeAge(birth, on);
  return {
    age,
    kazoe,
    ymd,
    daysLived: on - birth,
    nextBirthday: next,
    grade: gradeOn(birth, on),
    hayaumare: isHayaumare(birth),
    eto: eto(b.y),
    zodiac: zodiac(b.m, b.d),
    wareki: toWareki(birth),
    yaku: yakudoshi(kazoe),
    longevity: LONGEVITY.filter((l) => (l.kazoe ? kazoe : age) === l.age),
  };
}

/** 年齢早見表の行（その年の 12/31 時点の満年齢・誕生日前の年齢・数え年） */
export function ageTableRows(year: number, span = 110) {
  const rows = [];
  for (let b = year; b >= year - span; b--) {
    const e = eto(b);
    const after = year - b;
    rows.push({
      birthYear: b,
      wareki: yearWarekiLabel(b),
      eto: e.label,
      kanshi: e.kanshi,
      after,
      before: Math.max(after - 1, 0),
      beforeValid: after > 0,
      kazoe: after + 1,
      notes: [
        ...LONGEVITY.filter((l) => (l.kazoe ? after + 1 : after) === l.age).map((l) => l.name + (l.kazoe ? '（数え）' : '')),
        ...(after === 18 ? ['成人（18 歳）'] : []),
        ...(after === 20 ? ['二十歳'] : []),
      ],
    });
  }
  return rows;
}

/** 学年早見表（年度ごとの、学年と生年月日の範囲） */
export function gradeTable(schoolYear: number) {
  const rows = [];
  for (let i = -3; i <= 15; i++) {
    const fy = schoolYear - 7 - i;
    rows.push({
      grade: gradeLabel(i).label,
      from: toSerial(fy, 4, 2),
      to: toSerial(fy + 1, 4, 1),
    });
  }
  return rows;
}
