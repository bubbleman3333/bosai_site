/**
 * 生年月日から、学歴の入学・卒業の年月を出す（早見表）。
 * 日本の学年は 4 月 2 日生まれ〜翌年 4 月 1 日生まれで 1 学年。1 月 1 日〜4 月 1 日生まれ（早生まれ）は、前の年に生まれた人と同じ学年になる。
 * 小学校の入学は、満 6 歳になった日の翌日以後の最初の 4 月（学校教育法 第 17 条）。
 */
import { parseYmd, warekiYear } from './wareki.ts';

export type Course = 'high' | 'senmon' | 'tandai' | 'univ' | 'univ6' | 'master' | 'doctor';

export const COURSES: { id: Course; label: string }[] = [
  { id: 'high', label: '高校まで' },
  { id: 'senmon', label: '専門学校' },
  { id: 'tandai', label: '短期大学（2 年）' },
  { id: 'univ', label: '大学（4 年）' },
  { id: 'univ6', label: '大学（6 年制: 医・歯・薬・獣医）' },
  { id: 'master', label: '大学院（修士・博士前期）' },
  { id: 'doctor', label: '大学院（博士後期まで）' },
];

export type Adjust = {
  course: Course;
  /** 高校卒業から大学・専門・短大に入るまでの年数（浪人） */
  ronin: number;
  /** 中学までの留年・休学・留学の年数（中学卒業以降が遅れる） */
  delayJunior: number;
  /** 高校の留年・休学・留学の年数 */
  delayHigh: number;
  /** 大学・専門・短大の留年・休学・留学の年数 */
  delayCollege: number;
  /** 専門学校の修業年数（1〜4） */
  senmonYears: number;
  /** 大学院（修士）の年数 */
  masterYears: number;
  /** 大学院（博士後期）の年数 */
  doctorYears: number;
};

export const DEFAULT_ADJUST: Adjust = { course: 'univ', ronin: 0, delayJunior: 0, delayHigh: 0, delayCollege: 0, senmonYears: 2, masterYears: 2, doctorYears: 3 };

export type SchoolEvent = {
  id: string;
  /** 学歴欄に入れるときの文の例（学校名は空欄の【 】） */
  label: string;
  stage: 'elem' | 'junior' | 'high' | 'college' | 'master' | 'doctor';
  kind: 'in' | 'out';
  y: number;
  m: number;
};

/** 学年の「年度」（4/2〜翌 4/1 生まれ → 4/2 側の年） */
export function schoolYearOf(birth: string): number | null {
  const p = parseYmd(birth);
  if (!p) return null;
  const [y, m, d] = p;
  return m > 4 || (m === 4 && d >= 2) ? y : y - 1;
}

/** 早生まれ（1/1〜4/1 生まれ）か */
export function isHayaumare(birth: string): boolean {
  const p = parseYmd(birth);
  if (!p) return false;
  return p[1] < 4 || (p[1] === 4 && p[2] === 1);
}

/** 小学校に入学する年（4 月） */
export function elementaryEntry(birth: string): number | null {
  const sy = schoolYearOf(birth);
  return sy === null ? null : sy + 7;
}

const clampInt = (n: unknown, lo: number, hi: number, def: number) => {
  const v = typeof n === 'number' && Number.isFinite(n) ? Math.round(n) : def;
  return Math.min(hi, Math.max(lo, v));
};

export function normalizeAdjust(a: Partial<Adjust> = {}): Adjust {
  const course = COURSES.some((c) => c.id === a.course) ? (a.course as Course) : DEFAULT_ADJUST.course;
  return {
    course,
    ronin: clampInt(a.ronin, 0, 10, 0),
    delayJunior: clampInt(a.delayJunior, 0, 5, 0),
    delayHigh: clampInt(a.delayHigh, 0, 5, 0),
    delayCollege: clampInt(a.delayCollege, 0, 10, 0),
    senmonYears: clampInt(a.senmonYears, 1, 4, 2),
    masterYears: clampInt(a.masterYears, 1, 4, 2),
    doctorYears: clampInt(a.doctorYears, 1, 6, 3),
  };
}

/** 入学・卒業の年月の一覧（古い順） */
export function schoolEvents(birth: string, adj: Partial<Adjust> = {}): SchoolEvent[] {
  const e = elementaryEntry(birth);
  if (e === null) return [];
  const a = normalizeAdjust(adj);
  const out: SchoolEvent[] = [];
  const push = (id: string, stage: SchoolEvent['stage'], kind: 'in' | 'out', y: number, label: string) => out.push({ id, stage, kind, y, m: kind === 'in' ? 4 : 3, label });

  push('elem-in', 'elem', 'in', e, '【　】市立【　】小学校 入学');
  push('elem-out', 'elem', 'out', e + 6, '【　】市立【　】小学校 卒業');
  push('junior-in', 'junior', 'in', e + 6, '【　】市立【　】中学校 入学');
  const juniorOut = e + 9 + a.delayJunior;
  push('junior-out', 'junior', 'out', juniorOut, '【　】市立【　】中学校 卒業');
  push('high-in', 'high', 'in', juniorOut, '【　】県立【　】高等学校【　】科 入学');
  const highOut = juniorOut + 3 + a.delayHigh;
  push('high-out', 'high', 'out', highOut, '【　】県立【　】高等学校【　】科 卒業');
  if (a.course === 'high') return out;

  const cIn = highOut + a.ronin;
  const years = a.course === 'senmon' ? a.senmonYears : a.course === 'tandai' ? 2 : a.course === 'univ6' ? 6 : 4;
  const cOut = cIn + years + a.delayCollege;
  const name =
    a.course === 'senmon' ? '【　】専門学校【　】科' : a.course === 'tandai' ? '【　】短期大学【　】学科' : '【　】大学【　】学部【　】学科';
  push('college-in', 'college', 'in', cIn, `${name} 入学`);
  push('college-out', 'college', 'out', cOut, `${name} 卒業`);
  if (a.course !== 'master' && a.course !== 'doctor') return out;

  const mOut = cOut + a.masterYears;
  push('master-in', 'master', 'in', cOut, '【　】大学大学院【　】研究科 修士課程 入学');
  push('master-out', 'master', 'out', mOut, '【　】大学大学院【　】研究科 修士課程 修了');
  if (a.course === 'master') return out;
  push('doctor-in', 'doctor', 'in', mOut, '【　】大学大学院【　】研究科 博士後期課程 入学');
  push('doctor-out', 'doctor', 'out', mOut + a.doctorYears, '【　】大学大学院【　】研究科 博士後期課程 修了');
  return out;
}

/** 生まれ年（4/2〜12/31 生まれと早生まれ）ごとの早見表の行。静的なページの表に使う */
export function hayamiRow(birthYear: number): { birth: string; hayau: string; elemIn: string; juniorOut: string; highOut: string; univOut: string } {
  const f = (y: number, m: number) => `${y}年${m}月（${warekiYear(y, m, 1)}）`;
  const late = `${birthYear}-06-01`;
  const ev = schoolEvents(late, { course: 'univ' });
  const at = (id: string) => ev.find((x) => x.id === id)!;
  return {
    birth: `${birthYear}年（${warekiYear(birthYear, 6, 1)}）4/2〜12/31 生まれ`,
    hayau: `${birthYear + 1}年 1/1〜4/1 生まれ`,
    elemIn: f(at('elem-in').y, 4),
    juniorOut: f(at('junior-out').y, 3),
    highOut: f(at('high-out').y, 3),
    univOut: f(at('college-out').y, 3),
  };
}
