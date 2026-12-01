import { describe, expect, it } from 'vitest';
import { fromISO, toISO } from '../src/lib/date.ts';
import { buildIcs, nthWeekdayOf, occurrences, ruleLabel, type CalEvent } from '../src/lib/events.ts';
import { warekiDate, warekiYear, weekNumber } from '../src/lib/koyomi.ts';
import { HOLES, PAPER_MM, monthWeeks, planPages, sheetSize, pageCss } from '../src/lib/layout.ts';
import { DEFAULT_SETTINGS, sanitize, withPreset } from '../src/lib/settings.ts';

const s = (iso: string) => fromISO(iso)!;
const ev = (rule: CalEvent['rule'], extra: Partial<CalEvent> = {}): CalEvent => ({ id: 'x', title: 'テスト', rule, member: 0, ...extra });
const list = (e: CalEvent, a: string, b: string) => occurrences(e, s(a), s(b)).map(toISO);

describe('繰り返しの予定', () => {
  it('第 2・第 4 水曜（2027 年 1 月）', () => {
    expect(list(ev({ kind: 'nth', nths: [2, 4], weekday: 3 }), '2027-01-01', '2027-01-31')).toEqual(['2027-01-13', '2027-01-27']);
  });
  it('第 5 ○曜は無い月には入らない。最終○曜（-1）は月の最後のその曜日', () => {
    expect(list(ev({ kind: 'nth', nths: [5], weekday: 1 }), '2027-02-01', '2027-03-31')).toEqual(['2027-03-29']);
    expect(list(ev({ kind: 'nth', nths: [-1], weekday: 5 }), '2027-01-01', '2027-03-31')).toEqual(['2027-01-29', '2027-02-26', '2027-03-26']);
    expect(nthWeekdayOf(2027, 2, 5, 1)).toBeNull();
  });
  it('月末（うるう年の 2 月 29 日も）', () => {
    expect(list(ev({ kind: 'monthEnd' }), '2028-01-01', '2028-04-30')).toEqual(['2028-01-31', '2028-02-29', '2028-03-31', '2028-04-30']);
  });
  it('毎月 31 日は 31 日がない月には入らない', () => {
    expect(list(ev({ kind: 'monthly', day: 31 }), '2027-01-01', '2027-04-30')).toEqual(['2027-01-31', '2027-03-31']);
  });
  it('毎週 月・木、祝日を除く（2027/1/11 成人の日を除く）', () => {
    const e = ev({ kind: 'weekly', weekdays: [1, 4] }, { skipHolidays: true });
    expect(list(e, '2027-01-04', '2027-01-15')).toEqual(['2027-01-04', '2027-01-07', '2027-01-14']);
  });
  it('毎年の記念日（2/29 は平年は 2/28）と 1 回だけの予定', () => {
    expect(list(ev({ kind: 'yearly', month: 2, day: 29 }), '2026-01-01', '2028-12-31')).toEqual(['2026-02-28', '2027-02-28', '2028-02-29']);
    expect(list(ev({ kind: 'once', date: '2027-05-05' }), '2027-01-01', '2027-12-31')).toEqual(['2027-05-05']);
  });
  it('規則の表示', () => {
    expect(ruleLabel({ kind: 'nth', nths: [4, 2], weekday: 3 })).toBe('毎月 第2・第4 水曜');
    expect(ruleLabel({ kind: 'weekly', weekdays: [4, 1] })).toBe('毎週 月・木曜');
    expect(ruleLabel({ kind: 'monthEnd' })).toBe('毎月 月末');
  });
});

describe('ICS', () => {
  const events: CalEvent[] = [
    ev({ kind: 'nth', nths: [2, 4], weekday: 3 }, { id: 'a', title: '資源ごみ' }),
    ev({ kind: 'weekly', weekdays: [1] }, { id: 'b', title: '燃える,ごみ;', skipHolidays: true }),
    ev({ kind: 'once', date: '2029-01-01' }, { id: 'c', title: '期間外' }),
  ];
  const ics = buildIcs(events, s('2027-01-01'), s('2027-12-31'), [{ name: 'ゴミ', color: '#000000' }], new Date('2026-12-01T00:00:00Z'));
  it('RRULE・EXDATE・エスケープ・CRLF', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\n')).toBe(true);
    expect(ics).toContain('RRULE:FREQ=MONTHLY;BYDAY=2WE,4WE;UNTIL=20271231');
    expect(ics).toContain('DTSTART;VALUE=DATE:20270113');
    expect(ics).toContain('SUMMARY:燃える\\,ごみ\\;');
    expect(ics).toContain('EXDATE;VALUE=DATE:20270111');
    expect(ics).not.toContain('期間外');
    expect(ics.split('\r\n').every((l) => new TextEncoder().encode(l).length <= 75)).toBe(true);
  });
});

describe('週番号・和暦', () => {
  it('ISO 週番号（2027/1/1 は 2026 年の第 53 週、2027/1/4 は第 1 週、2026/12/31 は第 53 週）', () => {
    expect(weekNumber(s('2027-01-01'), 'iso')).toBe(53);
    expect(weekNumber(s('2027-01-04'), 'iso')).toBe(1);
    expect(weekNumber(s('2026-12-31'), 'iso')).toBe(53);
    expect(weekNumber(s('2028-01-03'), 'iso')).toBe(1);
  });
  it('1 月 1 日を含む週を第 1 週とする数え方', () => {
    expect(weekNumber(s('2027-01-01'), 'simple', 0)).toBe(1);
    expect(weekNumber(s('2027-01-03'), 'simple', 0)).toBe(2);
    expect(weekNumber(s('2027-01-03'), 'simple', 1)).toBe(1);
  });
  it('和暦', () => {
    expect(warekiYear(2026)).toBe('令和8年');
    expect(warekiYear(2027)).toBe('令和9年');
    expect(warekiYear(2028)).toBe('令和10年');
    expect(warekiYear(2019)).toBe('平成31年／令和元年');
    expect(warekiDate(s('2027-05-01'))).toBe('令和9年5月1日');
  });
});

describe('レイアウトの寸法とページ数', () => {
  it('用紙（mm）', () => {
    expect(sheetSize({ layout: 'year', paper: 'A4', orient: 'portrait' })).toEqual({ w: 210, h: 297 });
    expect(sheetSize({ layout: 'year', paper: 'A3', orient: 'landscape' })).toEqual({ w: 420, h: 297 });
    expect(sheetSize({ layout: 'month', paper: 'A4', orient: 'landscape' })).toEqual({ w: 297, h: 210 });
    expect(sheetSize({ layout: 'desk', paper: 'hagaki', orient: 'landscape' })).toEqual({ w: 148, h: 100 });
    expect(sheetSize({ layout: 'desk', paper: 'L', orient: 'landscape', fold: true })).toEqual({ w: 210, h: 297 });
    expect(sheetSize({ layout: 'refill', paper: 'bible', orient: 'landscape' })).toEqual({ w: 95, h: 171 });
    expect(PAPER_MM.M5).toMatchObject({ w: 62, h: 105 });
    expect(pageCss({ w: 210, h: 297 })).toBe('@page{size:210mm 297mm;margin:0}');
  });
  it('ページ数（年間 1、月間 12、2 か月 6、3 か月 4、表紙で +1、卓上の折り目つきは 2 か月で 1 枚）', () => {
    const base = { start: { y: 2027, m: 1 }, count: 12, weekStart: 0 as const, cover: false };
    expect(planPages({ ...base, layout: 'year' })).toHaveLength(1);
    expect(planPages({ ...base, layout: 'month' })).toHaveLength(12);
    expect(planPages({ ...base, layout: 'two' })).toHaveLength(6);
    expect(planPages({ ...base, layout: 'three' })).toHaveLength(4);
    expect(planPages({ ...base, layout: 'month', cover: true })).toHaveLength(13);
    expect(planPages({ ...base, layout: 'desk', fold: true })).toHaveLength(6);
    expect(planPages({ ...base, layout: 'refill', count: 13 })).toHaveLength(13);
    // 2027 年の週間（日曜始まり）: 2026/12/27 の週〜2027/12/26 の週 = 53 週
    const weeks = planPages({ ...base, layout: 'week' });
    expect(weeks).toHaveLength(53);
    expect(weeks[0]).toEqual({ kind: 'week', start: s('2026-12-27') });
  });
  it('4 月始まり（2027 年 4 月〜2028 年 3 月）', () => {
    const p = planPages({ layout: 'year', start: { y: 2027, m: 4 }, count: 12, weekStart: 1, cover: false });
    expect(p[0].kind === 'year' && p[0].months.at(-1)).toEqual({ y: 2028, m: 3 });
  });
  it('月の行: 2027 年 1 月（日曜始まり 6 行、月曜始まり 5 行）・2026 年 2 月（日曜始まり 4 行）', () => {
    expect(monthWeeks(2027, 1, 0)).toHaveLength(6);
    expect(monthWeeks(2027, 1, 1)).toHaveLength(5);
    expect(monthWeeks(2026, 2, 0)).toHaveLength(4);
    expect(toISO(monthWeeks(2027, 1, 1)[0][0])).toBe('2026-12-28');
    expect(monthWeeks(2026, 2, 0, true)).toHaveLength(6);
  });
  it('手帳の穴は 19 mm 間隔で、用紙の中に収まる', () => {
    for (const [p, holes] of Object.entries(HOLES)) {
      const h = PAPER_MM[p as keyof typeof PAPER_MM].h;
      expect(holes!.every((y) => y > 5 && y < h - 5)).toBe(true);
      expect(holes![1] - holes![0]).toBe(19);
    }
  });
});

describe('設定の検査', () => {
  it('不正な値は既定値に、範囲外の年は 2027 年に', () => {
    const x = sanitize({ layout: 'zzz', year: 2099, show: { rokuyou: true }, events: [{ title: 'a', rule: { kind: 'bad' } }, { title: 'b', rule: { kind: 'monthEnd' } }] });
    expect(x.layout).toBe('year');
    expect(x.year).toBe(2027);
    expect(x.show.rokuyou).toBe(true);
    expect(x.events.map((e) => e.title)).toEqual(['b']);
  });
  it('レイアウトに合わない用紙は、そのレイアウトの最初の用紙に', () => {
    expect(sanitize({ layout: 'desk', paper: 'A3' }).paper).toBe('hagaki');
  });
  it('ランディングのプリセットを重ねる', () => {
    const x = withPreset(DEFAULT_SETTINGS, { layout: 'month', year: 2026, show: { rokuyou: true } as never });
    expect([x.layout, x.year, x.show.rokuyou, x.show.holidays]).toEqual(['month', 2026, true, true]);
  });
});
