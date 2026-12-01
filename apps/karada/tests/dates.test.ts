import { describe, expect, it } from 'vitest';
import { addDays, addMonths, diffDays, isYmd, jpDate, todayYmd } from '../src/lib/dates.ts';
import { dueDate, gestAt, maternityLeaveStart, monthOf, naegele, postnatalLeaveEnd, pregnancy, trimesterOf } from '../src/lib/pregnancy.ts';

describe('日付', () => {
  it('うるう年・月末・年またぎ', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(diffDays('2026-01-01', '2027-01-01')).toBe(365);
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-05-10', 9)).toBe('2027-02-10');
    expect(isYmd('2026-02-30')).toBe(false);
    expect(isYmd('2026-12-01')).toBe(true);
    expect(jpDate('2026-12-01')).toBe('2026年12月1日（火）');
    expect(todayYmd(new Date(2026, 11, 1, 23, 59).getTime())).toBe('2026-12-01');
  });
});

describe('妊娠週数・出産予定日', () => {
  it('予定日 = 最終月経開始日 + 280 日', () => {
    expect(dueDate('2026-04-01')).toBe('2027-01-06');
    expect(dueDate('2026-01-01')).toBe('2026-10-08');
    expect(dueDate('2027-05-25')).toBe('2028-02-29');
  });

  it('月経周期で補正（35 日周期は 7 日遅く、25 日周期は 3 日早く）', () => {
    expect(dueDate('2026-04-01', 35)).toBe('2027-01-13');
    expect(dueDate('2026-04-01', 25)).toBe('2027-01-03');
  });

  it('ネーゲレ概算法（月 −3 / +9、日 +7）', () => {
    expect(naegele('2026-04-01')).toBe('2027-01-08');
    expect(naegele('2026-01-10')).toBe('2026-10-17');
    expect(naegele('2026-03-28')).toBe('2027-01-04');
  });

  it('週数・日数・月数・時期の境界', () => {
    expect(gestAt('2026-04-01', '2026-04-01')).toEqual({ weeks: 0, days: 0, total: 0 });
    expect(gestAt('2026-04-01', '2026-04-14')).toEqual({ weeks: 1, days: 6, total: 13 });
    expect(gestAt('2026-04-01', '2027-01-06')).toMatchObject({ weeks: 40, days: 0 });
    expect(monthOf(0)).toBe(1);
    expect(monthOf(3)).toBe(1);
    expect(monthOf(4)).toBe(2);
    expect(monthOf(39)).toBe(10);
    expect(trimesterOf(13)).toBe('妊娠初期');
    expect(trimesterOf(14)).toBe('妊娠中期');
    expect(trimesterOf(27)).toBe('妊娠中期');
    expect(trimesterOf(28)).toBe('妊娠後期');
  });

  it('最終月経日から: 今日（2026-12-01）の週数と予定日まで', () => {
    const r = pregnancy({ mode: 'lmp', date: '2026-09-01', today: '2026-12-01' })!;
    expect(r.due).toBe('2027-06-08');
    expect(r.today).toMatchObject({ weeks: 13, days: 0 });
    expect(r.month).toBe(4);
    expect(r.trimester).toBe('妊娠初期');
    expect(r.daysLeft).toBe(189);
    expect(r.milestones.find((m) => m.key === 'term')!.date).toBe('2027-05-18');
    expect(r.milestones.find((m) => m.key === 'due')!.date).toBe('2027-06-08');
  });

  it('予定日から逆算', () => {
    const r = pregnancy({ mode: 'due', date: '2027-06-08', today: '2026-12-01' })!;
    expect(r.lmp).toBe('2026-09-01');
    expect(r.today.weeks).toBe(13);
  });

  it('不正な日付は null、周期の範囲外は 28 日として扱う', () => {
    expect(pregnancy({ mode: 'lmp', date: '2026-02-30', today: '2026-12-01' })).toBeNull();
    expect(pregnancy({ mode: 'lmp', date: '2026-09-01', cycle: 90, today: '2026-12-01' })!.due).toBe('2027-06-08');
  });

  it('産前休業（予定日を含め 42 日・多胎 98 日）と産後 8 週間', () => {
    expect(maternityLeaveStart('2027-06-08')).toBe('2027-04-28');
    expect(diffDays('2027-04-28', '2027-06-08') + 1).toBe(42);
    expect(maternityLeaveStart('2027-06-08', true)).toBe('2027-03-03');
    expect(postnatalLeaveEnd('2027-06-08')).toBe('2027-08-03');
  });
});
