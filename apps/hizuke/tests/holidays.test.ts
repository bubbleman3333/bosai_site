import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { holidaysOfYear, holidayName, isHoliday, vernalEquinoxDay, autumnalEquinoxDay, nthWeekday, holidaysBetween, isForecastYear } from '../src/lib/holidays.ts';
import { fromISO, toISO, toSerial, weekday } from '../src/lib/date.ts';

/** 照合用の既知の一覧（内閣府の「国民の祝日」に基づくデータ。tests/fixtures の説明を参照） */
const fixture = JSON.parse(readFileSync(new URL('./fixtures/holidays-1970-2030.json', import.meta.url), 'utf8')) as { years: Record<string, Array<[string, string]>> };

const STANDARD = new Set(['元日', '成人の日', '建国記念の日', '春分の日', '天皇誕生日', '憲法記念日', 'こどもの日', '敬老の日', '秋分の日', '体育の日', '文化の日', '勤労感謝の日', 'みどりの日', '海の日', '昭和の日', '山の日', 'スポーツの日']);

function kindOf(name: string) {
  if (name.includes('振替休日')) return 'substitute';
  if (name === '休日') return 'citizens';
  return 'national';
}

describe('祝日: 既知の一覧と照合（2000〜2030 年）', () => {
  for (let y = 2000; y <= 2030; y++) {
    it(`${y} 年`, () => {
      const expected = fixture.years[y].map(([d, n]) => ({ d, kind: kindOf(n), n }));
      const actual = holidaysOfYear(y).map((h) => ({ d: toISO(h.serial), kind: h.kind, n: h.name }));
      expect(actual.map((a) => `${a.d} ${a.kind}`)).toEqual(expected.map((e) => `${e.d} ${e.kind}`));
      for (const e of expected) {
        if (!STANDARD.has(e.n)) continue;
        expect(actual.find((a) => a.d === e.d)?.n, `${e.d}`).toBe(e.n);
      }
    });
  }
});

describe('祝日: 1970〜1999 年も一致する（振替休日の始まり・国民の休日の始まり・特別な休日）', () => {
  it('1970〜1999 年の日付と種類', () => {
    for (let y = 1970; y <= 1999; y++) {
      const expected = fixture.years[y].map(([d, n]) => `${d} ${kindOf(n)}`);
      const actual = holidaysOfYear(y).map((h) => `${toISO(h.serial)} ${h.kind}`);
      expect(actual, String(y)).toEqual(expected);
    }
  });
});

describe('祝日: 個別のルール', () => {
  const name = (iso: string) => holidayName(fromISO(iso)!);
  it('ハッピーマンデー（成人の日・海の日・敬老の日・スポーツの日）', () => {
    expect(name('2026-01-12')).toBe('成人の日');
    expect(name('1999-01-15')).toBe('成人の日');
    expect(name('2000-01-10')).toBe('成人の日');
    expect(name('2002-07-20')).toBe('海の日');
    expect(name('2003-07-21')).toBe('海の日');
    expect(name('2026-09-21')).toBe('敬老の日');
    expect(name('2026-10-12')).toBe('スポーツの日');
    expect(name('2019-10-14')).toBe('体育の日');
  });
  it('東京オリンピック・パラリンピックの特例（2020・2021 年）', () => {
    expect(name('2020-07-23')).toBe('海の日');
    expect(name('2020-07-24')).toBe('スポーツの日');
    expect(name('2020-08-10')).toBe('山の日');
    expect(name('2020-10-12')).toBeNull();
    expect(name('2021-07-22')).toBe('海の日');
    expect(name('2021-07-23')).toBe('スポーツの日');
    expect(name('2021-08-08')).toBe('山の日');
    expect(name('2021-08-09')).toBe('振替休日');
    expect(name('2021-08-11')).toBeNull();
  });
  it('天皇誕生日の移り変わり（2019 年は無い）', () => {
    expect(name('1988-04-29')).toBe('天皇誕生日');
    expect(name('1989-04-29')).toBe('みどりの日');
    expect(name('2018-12-23')).toBe('天皇誕生日');
    expect(name('2019-12-23')).toBeNull();
    expect(name('2019-02-23')).toBeNull();
    expect(name('2020-02-23')).toBe('天皇誕生日');
    expect(name('2020-02-24')).toBe('振替休日');
  });
  it('2019 年の改元: 4/27〜5/6 の 10 連休', () => {
    const names = holidaysBetween(fromISO('2019-04-27')!, fromISO('2019-05-06')!).map((h) => `${toISO(h.serial)} ${h.name}`);
    expect(names).toEqual([
      '2019-04-29 昭和の日',
      '2019-04-30 国民の休日',
      '2019-05-01 天皇の即位の日',
      '2019-05-02 国民の休日',
      '2019-05-03 憲法記念日',
      '2019-05-04 みどりの日',
      '2019-05-05 こどもの日',
      '2019-05-06 振替休日',
    ]);
    expect(name('2019-10-22')).toBe('即位礼正殿の儀');
  });
  it('振替休日: 2007 年以降は祝日が続くときその後の最初の平日', () => {
    // 2008/5/4（日）みどりの日 → 5/6 が振替休日
    expect(name('2008-05-06')).toBe('振替休日');
    // 2025/5/4（日）→ 5/6 が振替休日
    expect(name('2025-05-06')).toBe('振替休日');
    // 2006 年まで: 5/3（日）でも 5/4 は国民の休日なので、5/6 は振替休日にならない… 1998/5/3（日）→ 5/4（月）振替休日
    expect(name('1998-05-04')).toBe('振替休日');
    // 振替休日が始まる前（1973/4/12 より前）
    expect(name('1973-02-12')).toBeNull();
    expect(name('1973-04-30')).toBe('振替休日');
  });
  it('国民の休日（シルバーウィーク）', () => {
    expect(name('2009-09-22')).toBe('国民の休日');
    expect(name('2015-09-22')).toBe('国民の休日');
    expect(name('2026-09-22')).toBe('国民の休日');
    expect(name('2032-09-21')).toBe('国民の休日');
    expect(name('2020-09-22')).toBe('秋分の日');
  });
  it('1988〜2006 年の 5/4 は国民の休日（日曜・振替休日を除く）', () => {
    expect(name('1988-05-04')).toBe('国民の休日');
    expect(name('1997-05-04')).toBeNull(); // 日曜
    expect(name('1992-05-04')).toBe('振替休日'); // 5/3 が日曜
    expect(name('2006-05-04')).toBe('国民の休日');
    expect(name('2007-05-04')).toBe('みどりの日');
  });
  it('春分・秋分の日（公表値と近似式）', () => {
    const v: Record<number, number> = { 2000: 20, 2012: 20, 2023: 21, 2024: 20, 2025: 20, 2026: 20, 2027: 21, 2044: 20, 2092: 19, 2099: 20 };
    for (const [y, d] of Object.entries(v)) expect(vernalEquinoxDay(Number(y)), y).toBe(d);
    const a: Record<number, number> = { 2000: 23, 2012: 22, 2024: 22, 2025: 23, 2026: 23, 2027: 23, 2044: 22, 1979: 24 };
    for (const [y, d] of Object.entries(a)) expect(autumnalEquinoxDay(Number(y)), y).toBe(d);
    expect(isForecastYear(2027)).toBe(false);
    expect(isForecastYear(2028)).toBe(true);
  });
  it('祝日法の施行（1948/7/20）より前は祝日なし・範囲外は空', () => {
    expect(isHoliday(toSerial(1948, 5, 3))).toBe(false);
    expect(isHoliday(toSerial(1948, 9, 15))).toBe(false); // 敬老の日はまだ無い
    expect(isHoliday(toSerial(1948, 9, 23))).toBe(true);
    expect(holidaysOfYear(1900)).toEqual([]);
    expect(holidaysOfYear(2100)).toEqual([]);
  });
  it('毎年の件数がふつう（15〜22 件）で、振替休日は必ず月〜土・祝日の翌日以降', () => {
    for (let y = 2000; y <= 2099; y++) {
      const list = holidaysOfYear(y);
      expect(list.length, String(y)).toBeGreaterThanOrEqual(15);
      expect(list.length, String(y)).toBeLessThanOrEqual(22);
      for (const h of list) if (h.kind !== 'national') expect(weekday(h.serial), toISO(h.serial)).not.toBe(0);
    }
  });
  it('nthWeekday', () => {
    expect(toISO(nthWeekday(2026, 1, 2, 1))).toBe('2026-01-12');
    expect(toISO(nthWeekday(2026, 11, 1, 0))).toBe('2026-11-01');
    expect(toISO(nthWeekday(2026, 5, 5, 5))).toBe('2026-05-29');
  });
});

import { longWeekends, monthGrid } from '../src/lib/calendar.ts';
import { DEFAULT_BIZ } from '../src/lib/business.ts';

describe('カレンダーと連休', () => {
  it('2026 年の 3 連休以上', () => {
    const lw = longWeekends(2026, DEFAULT_BIZ).map((r) => `${toISO(r.from)}+${r.days}`);
    expect(lw).toContain('2026-01-10+3');
    expect(lw).toContain('2026-05-02+5');
    expect(lw).toContain('2026-09-19+5'); // シルバーウィーク
    expect(lw).toContain('2026-11-21+3');
  });
  it('2019 年の 10 連休', () => {
    expect(longWeekends(2019, DEFAULT_BIZ).map((r) => `${toISO(r.from)}+${r.days}`)).toContain('2019-04-27+10');
  });
  it('月のカレンダー', () => {
    const g = monthGrid(2026, 12);
    expect(g[0][0].inMonth).toBe(false);
    expect(g[0][2]).toMatchObject({ inMonth: true, weekday: 2 });
    expect(toISO(g[0][2].serial)).toBe('2026-12-01');
    expect(g.length).toBe(5);
    const feb = monthGrid(2026, 2);
    expect(feb.length).toBe(4); // 2026/2 は日曜始まり 28 日
    expect(feb[1][3].holiday).toBe('建国記念の日');
    expect(monthGrid(2026, 12, true)[0][0].weekday).toBe(1);
  });
});
