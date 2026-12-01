import { describe, expect, it } from 'vitest';
import { ageOn, ageSummary, ageTableRows, birthFiscalYear, eto, gradeOn, gradeTable, isHayaumare, kazoeAge, nextBirthday, schoolMilestones, yakudoshi, zodiac } from '../src/lib/age.ts';
import { fromISO, toISO } from '../src/lib/date.ts';

const s = (iso: string) => fromISO(iso)!;

describe('満年齢・数え年', () => {
  it('誕生日の前日と当日', () => {
    expect(ageOn(s('2000-12-01'), s('2026-11-30'))).toBe(25);
    expect(ageOn(s('2000-12-01'), s('2026-12-01'))).toBe(26);
    expect(ageOn(s('2000-12-01'), s('2000-12-01'))).toBe(0);
  });
  it('2 月 29 日生まれ（うるう年でない年は 3/1 に 1 つ増える）', () => {
    expect(ageOn(s('2004-02-29'), s('2025-02-28'))).toBe(20);
    expect(ageOn(s('2004-02-29'), s('2025-03-01'))).toBe(21);
    expect(ageOn(s('2004-02-29'), s('2028-02-29'))).toBe(24);
    expect(toISO(nextBirthday(s('2004-02-29'), s('2026-12-01')).serial)).toBe('2027-03-01');
    expect(toISO(nextBirthday(s('2004-02-29'), s('2027-12-01')).serial)).toBe('2028-02-29');
  });
  it('数え年', () => {
    expect(kazoeAge(s('2000-12-31'), s('2000-12-31'))).toBe(1);
    expect(kazoeAge(s('2000-12-31'), s('2001-01-01'))).toBe(2);
    expect(kazoeAge(s('1990-06-15'), s('2026-12-01'))).toBe(37);
  });
  it('次の誕生日（当日は 0 日）', () => {
    expect(nextBirthday(s('1990-12-01'), s('2026-12-01'))).toMatchObject({ days: 0, age: 36 });
    const n = nextBirthday(s('1990-12-02'), s('2026-12-01'));
    expect(n.days).toBe(1);
    const m = nextBirthday(s('1990-11-30'), s('2026-12-01'));
    expect(toISO(m.serial)).toBe('2027-11-30');
    expect(m.days).toBe(364);
  });
});

describe('学年（早生まれ）', () => {
  it('4/1 生まれと 4/2 生まれは学年が違う', () => {
    expect(isHayaumare(s('2019-04-01'))).toBe(true);
    expect(isHayaumare(s('2019-04-02'))).toBe(false);
    expect(isHayaumare(s('2019-01-01'))).toBe(true);
    expect(birthFiscalYear(s('2019-04-01'))).toBe(2018);
    expect(birthFiscalYear(s('2019-04-02'))).toBe(2019);
    expect(gradeOn(s('2019-04-01'), s('2026-12-01')).label).toBe('小学 2 年生');
    expect(gradeOn(s('2019-04-02'), s('2026-12-01')).label).toBe('小学 1 年生');
    expect(gradeOn(s('2018-04-02'), s('2026-12-01')).label).toBe('小学 2 年生');
  });
  it('年度の切り替わり（3/31 と 4/1）', () => {
    expect(gradeOn(s('2019-05-10'), s('2026-03-31')).label).toBe('年長（5 歳児クラス）');
    expect(gradeOn(s('2019-05-10'), s('2026-04-01')).label).toBe('小学 1 年生');
    expect(gradeOn(s('2011-01-10'), s('2026-12-01')).label).toBe('高校 1 年生');
    expect(gradeOn(s('2007-04-02'), s('2026-12-01')).label).toContain('大学 1 年生');
    expect(gradeOn(s('2000-04-01'), s('2026-12-01')).stage).toBe('adult');
    expect(gradeOn(s('2025-04-01'), s('2026-12-01')).stage).toBe('preschool');
  });
  it('入学・卒業の年', () => {
    const m = schoolMilestones(s('2019-04-01'));
    expect(m.find((x) => x.label === '小学校入学')?.y).toBe(2025);
    expect(m.find((x) => x.label === '高校卒業')?.y).toBe(2037);
    expect(m.find((x) => x.label === '大学卒業（4 年制）')?.text).toBe('2041年（令和23年）3月');
    expect(schoolMilestones(s('2019-04-02')).find((x) => x.label === '小学校入学')?.y).toBe(2026);
  });
  it('学年早見表', () => {
    const t = gradeTable(2026);
    const e1 = t.find((r) => r.grade === '小学 1 年生')!;
    expect(toISO(e1.from)).toBe('2019-04-02');
    expect(toISO(e1.to)).toBe('2020-04-01');
    expect(t[0].grade).toBe('年少（3 歳児クラス）');
  });
});

describe('干支・星座・厄年', () => {
  it('干支', () => {
    expect(eto(2026)).toMatchObject({ branch: '午', kanshi: '丙午', kanshiReading: 'ひのえうま', animal: 'うま' });
    expect(eto(1984)).toMatchObject({ kanshi: '甲子', kanshiReading: 'きのえね' });
    expect(eto(2020).branch).toBe('子');
    expect(eto(2027).branch).toBe('未');
    expect(eto(1966).kanshi).toBe('丙午');
  });
  it('星座の境目', () => {
    expect(zodiac(12, 21)).toBe('いて座');
    expect(zodiac(12, 22)).toBe('やぎ座');
    expect(zodiac(1, 19)).toBe('やぎ座');
    expect(zodiac(1, 20)).toBe('みずがめ座');
    expect(zodiac(3, 21)).toBe('おひつじ座');
    expect(zodiac(8, 23)).toBe('おとめ座');
  });
  it('厄年（数え年）', () => {
    expect(yakudoshi(42).male).toBe('本厄（大厄）');
    expect(yakudoshi(33).female).toBe('本厄（大厄）');
    expect(yakudoshi(41).male).toBe('前厄');
    expect(yakudoshi(38).female).toBe('後厄');
    expect(yakudoshi(30)).toEqual({ male: undefined, female: undefined });
  });
  it('まとめ', () => {
    const a = ageSummary(s('1966-12-01'), s('2026-12-01'));
    expect(a.age).toBe(60);
    expect(a.longevity.map((l) => l.name)).toContain('還暦');
    expect(a.wareki?.text).toBe('昭和41年12月1日');
    expect(a.eto.kanshi).toBe('丙午');
    expect(a.zodiac).toBe('いて座');
  });
});

describe('年齢早見表', () => {
  it('2026 年の表', () => {
    const rows = ageTableRows(2026);
    expect(rows[0]).toMatchObject({ birthYear: 2026, after: 0, beforeValid: false, kazoe: 1 });
    const r2000 = rows.find((r) => r.birthYear === 2000)!;
    expect(r2000).toMatchObject({ after: 26, before: 25, wareki: '平成12年', eto: '辰（たつ）' });
    const r1989 = rows.find((r) => r.birthYear === 1989)!;
    expect(r1989.wareki).toBe('昭和64年／平成元年');
    expect(rows.find((r) => r.birthYear === 1966)!.notes).toContain('還暦');
    expect(rows.find((r) => r.birthYear === 2008)!.notes).toContain('成人（18 歳）');
    expect(rows.length).toBe(111);
  });
});
