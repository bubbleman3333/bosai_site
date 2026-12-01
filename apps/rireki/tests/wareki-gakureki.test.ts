import { describe, expect, it } from 'vitest';
import { elementaryEntry, hayamiRow, isHayaumare, normalizeAdjust, schoolEvents, schoolYearOf } from '../src/core/gakureki.ts';
import { ageAt, dateText, eraRows, parseYear, toWareki, warekiYear, yearCell } from '../src/core/wareki.ts';

const at = (birth: string, adj = {}) => {
  const ev = schoolEvents(birth, adj);
  return (id: string) => {
    const e = ev.find((x) => x.id === id);
    return e ? `${e.y}-${e.m}` : null;
  };
};

describe('和暦', () => {
  it('改元の日をまたぐ年月を正しく変換する', () => {
    expect(warekiYear(2019, 4, 30)).toBe('平成31年');
    expect(warekiYear(2019, 5, 1)).toBe('令和元年');
    expect(warekiYear(2019, 5, 1, false)).toBe('令和1年');
    expect(warekiYear(1989, 1, 7)).toBe('昭和64年');
    expect(warekiYear(1989, 1, 8)).toBe('平成元年');
    expect(warekiYear(1926, 12, 25)).toBe('昭和元年');
    expect(warekiYear(1926, 12, 24)).toBe('大正15年');
    expect(warekiYear(2026, 12, 1)).toBe('令和8年');
    expect(toWareki(1800)).toBeNull();
  });

  it('年の欄: 4 月入学・3 月卒業は日付 1 日で判定（2019 年 3・4 月は平成 31）', () => {
    expect(yearCell(2019, 3, 'wareki')).toBe('平成31');
    expect(yearCell(2019, 4, 'wareki')).toBe('平成31');
    expect(yearCell(2019, 5, 'wareki')).toBe('令和元');
    expect(yearCell(2020, 4, 'wareki')).toBe('令和2');
    expect(yearCell(2020, 4, 'seireki')).toBe('2020');
    expect(yearCell(0, 4, 'wareki')).toBe('');
  });

  it('年の入力は西暦・元号・略号・全角を受け付ける', () => {
    expect(parseYear('2020')).toBe(2020);
    expect(parseYear('２０２０年')).toBe(2020);
    expect(parseYear('令和2')).toBe(2020);
    expect(parseYear('R2')).toBe(2020);
    expect(parseYear('r2年')).toBe(2020);
    expect(parseYear('令和元')).toBe(2019);
    expect(parseYear('H31')).toBe(2019);
    expect(parseYear('平成元年')).toBe(1989);
    expect(parseYear('S64')).toBe(1989);
    expect(parseYear('5')).toBeNull();
    expect(parseYear('abc')).toBeNull();
    expect(parseYear('1700')).toBeNull();
    expect(parseYear('')).toBeNull();
  });

  it('日付の文字・満年齢・早見表の行', () => {
    expect(dateText('2026-12-01', 'wareki')).toBe('令和8年12月1日');
    expect(dateText('2026-12-01', 'seireki')).toBe('2026年12月1日');
    expect(dateText('2026-02-30', 'wareki')).toBe('');
    expect(ageAt('2000-12-02', '2026-12-01')).toBe(25);
    expect(ageAt('2000-12-01', '2026-12-01')).toBe(26);
    expect(ageAt('2004-02-29', '2025-02-28')).toBe(20);
    expect(eraRows(2019, 2019)[0].w).toBe('平成31年・令和元年');
    expect(eraRows(1989, 1989)[0].w).toBe('昭和64年・平成元年');
  });
});

describe('学歴の年の計算', () => {
  it('学年は 4/2〜翌 4/1。4/1 生まれと 1〜3 月生まれは早生まれ', () => {
    expect(schoolYearOf('2000-04-02')).toBe(2000);
    expect(schoolYearOf('2000-04-01')).toBe(1999);
    expect(schoolYearOf('2001-03-31')).toBe(2000);
    expect(schoolYearOf('2000-12-31')).toBe(2000);
    expect(isHayaumare('2001-01-01')).toBe(true);
    expect(isHayaumare('2001-04-01')).toBe(true);
    expect(isHayaumare('2001-04-02')).toBe(false);
    expect(schoolYearOf('bad')).toBeNull();
  });

  it('小学校の入学: 2000/5 生まれと 2001/3 生まれ（早生まれ）は同じ 2007 年 4 月', () => {
    expect(elementaryEntry('2000-05-10')).toBe(2007);
    expect(elementaryEntry('2001-03-15')).toBe(2007);
    expect(elementaryEntry('2001-04-02')).toBe(2008);
    expect(elementaryEntry('2000-04-01')).toBe(2006);
  });

  it('ストレートで大学（4 年）: 2000/5 生まれ → 高校卒業 2019/3・大学卒業 2023/3', () => {
    const g = at('2000-05-10');
    expect(g('elem-in')).toBe('2007-4');
    expect(g('elem-out')).toBe('2013-3');
    expect(g('junior-in')).toBe('2013-4');
    expect(g('junior-out')).toBe('2016-3');
    expect(g('high-in')).toBe('2016-4');
    expect(g('high-out')).toBe('2019-3');
    expect(g('college-in')).toBe('2019-4');
    expect(g('college-out')).toBe('2023-3');
    expect(g('master-in')).toBeNull();
  });

  it('早生まれは前の年の生まれと同じ年に卒業する', () => {
    expect(at('2001-02-14')('college-out')).toBe('2023-3');
    expect(at('2001-04-01')('college-out')).toBe('2023-3');
    expect(at('2001-04-02')('college-out')).toBe('2024-3');
  });

  it('浪人・留年・留学の年数だけ後ろにずれる', () => {
    const r1 = at('2000-05-10', { ronin: 1 });
    expect(r1('high-out')).toBe('2019-3');
    expect(r1('college-in')).toBe('2020-4');
    expect(r1('college-out')).toBe('2024-3');
    const r2 = at('2000-05-10', { ronin: 1, delayCollege: 1 });
    expect(r2('college-out')).toBe('2025-3');
    const h = at('2000-05-10', { delayHigh: 1 });
    expect(h('high-out')).toBe('2020-3');
    expect(h('college-in')).toBe('2020-4');
    const j = at('2000-05-10', { delayJunior: 1 });
    expect(j('junior-out')).toBe('2017-3');
    expect(j('high-in')).toBe('2017-4');
  });

  it('進路ごとの年数（高校まで・専門・短大・6 年制・修士・博士）', () => {
    expect(schoolEvents('2000-05-10', { course: 'high' }).map((e) => e.id).at(-1)).toBe('high-out');
    expect(at('2000-05-10', { course: 'senmon', senmonYears: 3 })('college-out')).toBe('2022-3');
    expect(at('2000-05-10', { course: 'tandai' })('college-out')).toBe('2021-3');
    expect(at('2000-05-10', { course: 'univ6' })('college-out')).toBe('2025-3');
    const m = at('2000-05-10', { course: 'master' });
    expect(m('master-in')).toBe('2023-4');
    expect(m('master-out')).toBe('2025-3');
    expect(m('doctor-in')).toBeNull();
    expect(at('2000-05-10', { course: 'doctor' })('doctor-out')).toBe('2028-3');
  });

  it('おかしな調整値は範囲に収める', () => {
    const a = normalizeAdjust({ ronin: -3, delayCollege: 99, senmonYears: 0, course: 'x' as never });
    expect(a.ronin).toBe(0);
    expect(a.delayCollege).toBe(10);
    expect(a.senmonYears).toBe(1);
    expect(a.course).toBe('univ');
    expect(schoolEvents('')).toEqual([]);
  });

  it('早見表の行（静的ページ用）', () => {
    const r = hayamiRow(2000);
    expect(r.elemIn).toBe('2007年4月（平成19年）');
    expect(r.highOut).toBe('2019年3月（平成31年）');
    expect(r.univOut).toBe('2023年3月（令和5年）');
    expect(r.hayau).toBe('2001年 1/1〜4/1 生まれ');
  });
});
