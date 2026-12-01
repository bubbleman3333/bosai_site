import { describe, expect, it } from 'vitest';
import { addMonths, addYears, countWeekdays, dayOfYear, daysInMonth, diffYMD, endOfMonth, formatJa, fromISO, fromSerial, fullMonths, isLeap, isoWeek, isValid, toISO, toSerial, todaySerial, weekday } from '../src/lib/date.ts';
import { parseDateText } from '../src/lib/parse.ts';

const s = (iso: string) => fromISO(iso)!;

describe('日付の基本', () => {
  it('うるう年', () => {
    expect([1900, 2000, 2024, 2025, 2100, 2400].map(isLeap)).toEqual([false, true, true, false, false, true]);
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(1900, 2)).toBe(28);
    expect(isValid(2026, 2, 29)).toBe(false);
    expect(isValid(2028, 2, 29)).toBe(true);
    expect(isValid(2026, 13, 1)).toBe(false);
  });
  it('通し日数と ISO 表記の往復・曜日', () => {
    expect(toSerial(1970, 1, 1)).toBe(0);
    expect(weekday(0)).toBe(4); // 木
    expect(weekday(s('2026-12-01'))).toBe(2); // 火
    for (const iso of ['1868-01-25', '1900-02-28', '2000-02-29', '2026-12-31', '2099-12-31']) expect(toISO(s(iso))).toBe(iso);
    expect(fromISO('2026-02-30')).toBeNull();
    expect(fromISO('abc')).toBeNull();
    expect(fromSerial(s('2026-12-01'))).toEqual({ y: 2026, m: 12, d: 1 });
    expect(formatJa(s('2026-12-01'))).toBe('2026年12月1日（火）');
  });
  it('今日（端末の日付）', () => {
    expect(toISO(todaySerial(new Date(2026, 11, 1, 23, 59)))).toBe('2026-12-01');
  });
  it('月の足し算: 月末の扱い（応当日が無ければ月末）', () => {
    expect(toISO(addMonths(s('2026-01-31'), 1).serial)).toBe('2026-02-28');
    expect(addMonths(s('2026-01-31'), 1).clamped).toBe(true);
    expect(toISO(addMonths(s('2028-01-31'), 1).serial)).toBe('2028-02-29');
    expect(toISO(addMonths(s('2026-03-31'), -1).serial)).toBe('2026-02-28');
    expect(toISO(addMonths(s('2026-12-15'), 3).serial)).toBe('2027-03-15');
    expect(toISO(addMonths(s('2026-01-15'), -13).serial)).toBe('2024-12-15');
    expect(toISO(addYears(s('2024-02-29'), 1).serial)).toBe('2025-02-28');
    expect(toISO(addYears(s('2024-02-29'), 4).serial)).toBe('2028-02-29');
    expect(toISO(endOfMonth(s('2024-02-10')))).toBe('2024-02-29');
  });
  it('年月日の差', () => {
    expect(diffYMD(s('2000-04-01'), s('2026-12-01'))).toEqual({ years: 26, months: 8, days: 0, sign: 1 });
    expect(diffYMD(s('2026-01-31'), s('2026-03-01'))).toEqual({ years: 0, months: 1, days: 1, sign: 1 });
    expect(diffYMD(s('2026-01-31'), s('2026-02-28'))).toEqual({ years: 0, months: 1, days: 0, sign: 1 });
    expect(diffYMD(s('2026-12-01'), s('2026-01-01'))).toEqual({ years: 0, months: 11, days: 0, sign: -1 });
    expect(diffYMD(s('2024-02-29'), s('2025-02-28'))).toEqual({ years: 1, months: 0, days: 0, sign: 1 });
    expect(fullMonths(s('2026-01-15'), s('2026-04-14'))).toBe(2);
    expect(fullMonths(s('2026-01-15'), s('2026-04-15'))).toBe(3);
  });
  it('年の何日目・週番号・曜日の数', () => {
    expect(dayOfYear(s('2024-12-31'))).toBe(366);
    expect(dayOfYear(s('2026-03-01'))).toBe(60);
    expect(isoWeek(s('2026-12-01'))).toEqual({ year: 2026, week: 49 });
    expect(isoWeek(s('2027-01-01'))).toEqual({ year: 2026, week: 53 });
    expect(isoWeek(s('2024-12-30'))).toEqual({ year: 2025, week: 1 });
    const c = countWeekdays(s('2026-12-01'), s('2026-12-31'));
    expect(c.reduce((a, b) => a + b)).toBe(31);
    expect(c[0]).toBe(4); // 日曜は 6,13,20,27
    expect(c[2]).toBe(5); // 火曜は 5 回
  });
});

describe('日付の入力の読み取り', () => {
  const today = s('2026-12-01');
  const p = (t: string) => {
    const r = parseDateText(t, today);
    return r.ok ? toISO(r.serial) : r.error;
  };
  it('いろいろな書き方', () => {
    expect(p('2026/12/24')).toBe('2026-12-24');
    expect(p('2026-1-5')).toBe('2026-01-05');
    expect(p('20270105')).toBe('2027-01-05');
    expect(p('２０２６年１２月２４日')).toBe('2026-12-24');
    expect(p('12/24')).toBe('2026-12-24');
    expect(p('1224')).toBe('2026-12-24');
    expect(p('105')).toBe('2026-01-05');
    expect(p('R8.12.24')).toBe('2026-12-24');
    expect(p('令和8年12月24日')).toBe('2026-12-24');
    expect(p('平成元年1月8日')).toBe('1989-01-08');
    expect(p('h31/4/30')).toBe('2019-04-30');
    expect(p('明日')).toBe('2026-12-02');
    expect(p('昨日')).toBe('2026-11-30');
    expect(p('今日')).toBe('2026-12-01');
  });
  it('不正な日付', () => {
    expect(p('2026/2/30')).toContain('ありません');
    expect(p('2/30')).toContain('ありません');
    expect(p('あいう')).toContain('読み取れません');
    expect(p('')).toContain('入力');
  });
  it('元号の範囲外は警告つきで受け付ける', () => {
    const r = parseDateText('平成31年5月1日', today);
    expect(r.ok && toISO(r.serial)).toBe('2019-05-01');
    expect(r.ok && r.warning).toContain('令和元年5月1日');
  });
});
