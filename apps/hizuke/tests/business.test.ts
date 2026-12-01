import { describe, expect, it } from 'vitest';
import { addBusinessDays, closedReason, countBusinessDays, decodeBiz, DEFAULT_BIZ, encodeBiz, isBusinessDay, nthBusinessDayOfMonth, PRESET_CLOSED, rollToBusinessDay, type BizOptions } from '../src/lib/business.ts';
import { fromISO, toISO } from '../src/lib/date.ts';

const s = (iso: string) => fromISO(iso)!;
const withNenmatsu: BizOptions = { ...DEFAULT_BIZ, closed: [PRESET_CLOSED[0].rule] };

describe('営業日', () => {
  it('土日・祝日は休み', () => {
    expect(isBusinessDay(s('2026-12-01'), DEFAULT_BIZ)).toBe(true);
    expect(closedReason(s('2026-12-05'), DEFAULT_BIZ)).toBe('土曜');
    expect(closedReason(s('2026-12-06'), DEFAULT_BIZ)).toBe('日曜');
    expect(closedReason(s('2026-11-23'), DEFAULT_BIZ)).toBe('勤労感謝の日');
    expect(closedReason(s('2026-09-22'), DEFAULT_BIZ)).toBe('国民の休日');
    expect(closedReason(s('2026-05-06'), DEFAULT_BIZ)).toBe('振替休日');
  });
  it('2026 年 12 月の営業日数（年末年始なし／あり）', () => {
    expect(countBusinessDays(s('2026-12-01'), s('2026-12-31'), DEFAULT_BIZ).business).toBe(23);
    const r = countBusinessDays(s('2026-12-01'), s('2026-12-31'), withNenmatsu);
    expect(r.business).toBe(20); // 29・30・31 が休み
    expect(r.company).toBe(3);
    expect(r.weekend).toBe(8);
  });
  it('2026 年の営業日数（土日祝休み）は 244 日（平日の祝日 17 日）', () => {
    expect(countBusinessDays(s('2026-01-01'), s('2026-12-31'), DEFAULT_BIZ).business).toBe(244);
  });
  it('GW をまたぐ 5 営業日後', () => {
    // 2026/4/30（木）→ 5/1（金）1, 5/7（木）2, 5/8 3, 5/11 4, 5/12 5
    expect(toISO(addBusinessDays(s('2026-04-30'), 5, DEFAULT_BIZ))).toBe('2026-05-12');
    expect(toISO(addBusinessDays(s('2026-05-12'), -5, DEFAULT_BIZ))).toBe('2026-04-30');
    expect(toISO(addBusinessDays(s('2026-05-03'), 0, DEFAULT_BIZ))).toBe('2026-05-07');
  });
  it('年末年始をまたぐ', () => {
    expect(toISO(addBusinessDays(s('2026-12-25'), 3, withNenmatsu))).toBe('2027-01-05');
    expect(closedReason(s('2027-01-02'), withNenmatsu)).toBe('土曜');
    expect(closedReason(s('2026-12-30'), withNenmatsu)).toBe('年末年始（12/29〜1/3）');
  });
  it('休みなら次（前）の営業日へ', () => {
    expect(toISO(rollToBusinessDay(s('2026-12-05'), DEFAULT_BIZ))).toBe('2026-12-07');
    expect(toISO(rollToBusinessDay(s('2026-12-05'), DEFAULT_BIZ, -1))).toBe('2026-12-04');
  });
  it('月の第 n 営業日・最終営業日', () => {
    expect(toISO(nthBusinessDayOfMonth(2027, 1, 1, DEFAULT_BIZ)!)).toBe('2027-01-04');
    expect(toISO(nthBusinessDayOfMonth(2027, 1, 1, withNenmatsu)!)).toBe('2027-01-04');
    expect(toISO(nthBusinessDayOfMonth(2026, 12, -1, withNenmatsu)!)).toBe('2026-12-28');
    expect(toISO(nthBusinessDayOfMonth(2026, 12, -1, DEFAULT_BIZ)!)).toBe('2026-12-31');
  });
  it('定休日（水曜休み・祝日営業）', () => {
    const o: BizOptions = { closedWeekdays: [3], holidays: false, closed: [{ type: 'date', date: '2026-12-25', label: '臨時休業' }] };
    expect(closedReason(s('2026-12-02'), o)).toBe('水曜（定休日）');
    expect(isBusinessDay(s('2026-11-23'), o)).toBe(true);
    expect(closedReason(s('2026-12-25'), o)).toBe('臨時休業');
  });
  it('逆順の範囲・すべて休み', () => {
    expect(countBusinessDays(s('2026-12-31'), s('2026-12-01'), DEFAULT_BIZ)).toMatchObject({ business: 23, sign: -1 });
    const all: BizOptions = { closedWeekdays: [0, 1, 2, 3, 4, 5, 6], holidays: true, closed: [] };
    expect(addBusinessDays(s('2026-12-01'), 5, all)).toBe(s('2026-12-01'));
  });
  it('URL 用の表現の往復', () => {
    const o: BizOptions = { closedWeekdays: [0, 6], holidays: true, closed: [PRESET_CLOSED[0].rule, { type: 'date', date: '2026-12-25', label: '創立記念日' }] };
    expect(decodeBiz(encodeBiz(o))).toEqual(o);
    expect(decodeBiz('w|h0')).toEqual({ closedWeekdays: [], holidays: false, closed: [] });
    expect(decodeBiz(null)).toBeNull();
  });
});
