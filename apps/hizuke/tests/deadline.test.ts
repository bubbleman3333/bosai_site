import { describe, expect, it } from 'vitest';
import { computeDeadline, countdown, periodEndMonths, type DeadlineInput } from '../src/lib/deadline.ts';
import { DEFAULT_BIZ } from '../src/lib/business.ts';
import { fromISO, toISO } from '../src/lib/date.ts';

const s = (iso: string) => fromISO(iso)!;
const calc = (p: Partial<Omit<DeadlineInput, "start">> & { start: string }) =>
  toISO(computeDeadline({ rule: 'days', n: 14, includeFirst: false, adjust: 'none', ...p, start: s(p.start) }, DEFAULT_BIZ).serial);

describe('期限の計算（民法の期間計算）', () => {
  it('14 日以内（初日不算入 / 算入）', () => {
    expect(calc({ start: '2026-12-01' })).toBe('2026-12-15');
    expect(calc({ start: '2026-12-01', includeFirst: true })).toBe('2026-12-14');
  });
  it('末日が休日なら翌営業日（民法 142 条）', () => {
    // 2026/12/20 は日曜 → 12/21
    expect(calc({ start: '2026-12-06', adjust: 'next' })).toBe('2026-12-21');
    expect(calc({ start: '2026-12-06', adjust: 'prev' })).toBe('2026-12-18');
    const r = computeDeadline({ start: s('2026-12-06'), rule: 'days', n: 14, includeFirst: false, adjust: 'next' }, DEFAULT_BIZ);
    expect(r.adjusted).toBe(true);
    expect(toISO(r.raw)).toBe('2026-12-20');
  });
  it('か月の期間: 応当日の前日、応当日が無ければ月末', () => {
    expect(calc({ start: '2026-01-15', rule: 'months', n: 1 })).toBe('2026-02-15');
    expect(calc({ start: '2026-01-30', rule: 'months', n: 1 })).toBe('2026-02-28');
    expect(calc({ start: '2026-01-31', rule: 'months', n: 1 })).toBe('2026-02-28');
    expect(calc({ start: '2026-02-28', rule: 'months', n: 1 })).toBe('2026-03-31');
    expect(calc({ start: '2026-03-31', rule: 'months', n: 1 })).toBe('2026-04-30');
    expect(calc({ start: '2027-12-01', rule: 'months', n: 3 })).toBe('2028-03-01');
    expect(calc({ start: '2028-01-30', rule: 'months', n: 1 })).toBe('2028-02-29');
    expect(toISO(periodEndMonths(s('2026-04-01'), 3))).toBe('2026-06-30');
  });
  it('週・年', () => {
    expect(calc({ start: '2026-12-01', rule: 'weeks', n: 2 })).toBe('2026-12-15');
    expect(calc({ start: '2026-12-01', rule: 'years', n: 1 })).toBe('2027-12-01');
    expect(calc({ start: '2024-02-28', rule: 'years', n: 1 })).toBe('2025-02-28');
  });
  it('◯か月後の月末・◯日', () => {
    expect(calc({ start: '2026-12-01', rule: 'monthEnd', n: 3 })).toBe('2027-03-31');
    expect(calc({ start: '2026-11-30', rule: 'monthEnd', n: 1 })).toBe('2026-12-31');
    expect(calc({ start: '2026-01-31', rule: 'monthEnd', n: 1 })).toBe('2026-02-28');
    expect(calc({ start: '2026-12-01', rule: 'monthEnd', n: 0 })).toBe('2026-12-31');
    expect(calc({ start: '2026-12-15', rule: 'monthDay', n: 1, day: 10 })).toBe('2027-01-10');
    expect(calc({ start: '2026-12-15', rule: 'monthDay', n: 2, day: 31 })).toBe('2027-02-28');
  });
  it('営業日', () => {
    expect(calc({ start: '2026-04-30', rule: 'business', n: 5 })).toBe('2026-05-12');
    expect(calc({ start: '2026-04-30', rule: 'business', n: 5, includeFirst: true })).toBe('2026-05-11');
    expect(calc({ start: '2026-05-03', rule: 'business', n: 1, includeFirst: true })).toBe('2026-05-07');
  });
  it('期日の◯日前', () => {
    expect(calc({ start: '2026-12-31', rule: 'before', n: 30 })).toBe('2026-12-01');
  });
  it('カウントダウン', () => {
    expect(countdown(s('2026-12-01'), s('2026-12-25'))).toMatchObject({ days: 24, past: false, weeks: 3, restDays: 3 });
    expect(countdown(s('2026-12-01'), s('2026-12-01')).isToday).toBe(true);
    expect(countdown(s('2026-12-01'), s('2026-11-30')).past).toBe(true);
  });
});
