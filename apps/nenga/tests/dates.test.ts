import { describe, expect, it } from 'vitest';
import { daysBetween, jpDate, nthWeekday, postStatus, reiwaKanji, shigotoHajime, shougatsu, targetYear } from '../src/lib/dates.ts';
import { postalFor } from '../src/data/postal.ts';

describe('日付', () => {
  it('年賀状の対象の年: 7〜12 月は来年', () => {
    expect(targetYear(new Date(2026, 11, 1))).toBe(2027);
    expect(targetYear(new Date(2026, 6, 1))).toBe(2027);
    expect(targetYear(new Date(2027, 0, 5))).toBe(2027);
    expect(targetYear(new Date(2027, 5, 30))).toBe(2027);
  });
  it('和暦', () => {
    expect(reiwaKanji(2027)).toBe('令和九年');
    expect(reiwaKanji(2019)).toBe('令和元年');
    expect(reiwaKanji(2028)).toBe('令和十年');
  });
  it('曜日・日数・第 n 月曜', () => {
    expect(jpDate('2026-12-27')).toBe('12 月 27 日（日）');
    expect(jpDate('2027-01-01', true)).toBe('2027 年 1 月 1 日（金）');
    expect(daysBetween(new Date(2026, 11, 1), new Date(2026, 11, 27))).toBe(26);
    expect(daysBetween(new Date(2026, 11, 31), new Date(2027, 0, 1))).toBe(1);
    expect(nthWeekday(2027, 1, 1, 2).getDate()).toBe(11);
    expect(nthWeekday(2028, 1, 1, 2).getDate()).toBe(10);
  });
  it('仕事始め: 1 月 4 日、土日なら次の月曜', () => {
    expect(shigotoHajime(2027).getDate()).toBe(4);
    expect(shigotoHajime(2026).getDate()).toBe(5);
    expect(shigotoHajime(2025).getDate()).toBe(6);
  });
  it('正月の行事（2027 年）', () => {
    const s = shougatsu(2027);
    expect(s.find((x) => x.name === '成人の日')!.date).toBe('2027-01-11');
    expect(s.map((x) => x.date)).toEqual([...s.map((x) => x.date)].sort());
  });
  it('日本郵便の日程（2027 年用）と未設定の年', () => {
    const p = postalFor(2027);
    expect([p.saleStart, p.acceptStart, p.ganjitsuBy, p.price]).toEqual(['2026-11-02', '2026-12-20', '2026-12-27', 85]);
    expect(postalFor(2030).acceptStart).toBeNull();
  });
  it('投函の案内', () => {
    expect(postStatus(new Date(2026, 11, 1))).toMatchObject({ kind: 'before', days: 26 });
    expect(postStatus(new Date(2026, 11, 22))).toMatchObject({ kind: 'open', days: 5 });
    expect(postStatus(new Date(2026, 11, 27))).toMatchObject({ kind: 'open', days: 0 });
    expect(postStatus(new Date(2026, 11, 29)).kind).toBe('late');
    expect(postStatus(new Date(2027, 0, 3)).kind).toBe('after');
    expect(postStatus(new Date(2029, 11, 1)).kind).toBe('unknown');
  });
});
