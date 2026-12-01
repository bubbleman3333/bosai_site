import { describe, expect, it } from 'vitest';
import { compareMinWage, convert } from '../src/core/convert.ts';
import { balance, fiveDay, grantDays, grantsUntil, kubunOf, type LeaveRecord } from '../src/core/leave.ts';
import { checkLimits } from '../src/core/limit.ts';
import { calcPay, DEFAULT_RATES, monthlyAvgHours, unitPrice, type UnitInput } from '../src/core/pay.ts';
import { defaultData, fixData, restoreJson, backupJson } from '../src/core/store.ts';

const U: UnitInput = { type: 'monthly', salary: 300000, excluded: 20000, avgHours: 0, annualHolidays: 125, dailyHours: 8, leap: false, hourly: 0, daily: 0 };

describe('月給からの単価', () => {
  it('月平均所定労働時間 =（365 − 年間休日）× 1 日 ÷ 12', () => {
    expect(monthlyAvgHours(125, 8)).toBe(160);
    expect(monthlyAvgHours(120, 8)).toBeCloseTo(163.333, 3);
    expect(monthlyAvgHours(126, 8, true)).toBe(160);
    expect(monthlyAvgHours(400, 8)).toBe(0);
  });
  it('(300,000 − 20,000) ÷ 160 = 1,750 円', () => {
    expect(unitPrice(U).unit).toBe(1750);
    expect(unitPrice({ ...U, avgHours: 140 }).unit).toBe(2000);
  });
  it('時給・日給', () => {
    expect(unitPrice({ ...U, type: 'hourly', hourly: 1200 }).unit).toBe(1200);
    expect(unitPrice({ ...U, type: 'daily', daily: 10000, dailyHours: 8 }).unit).toBe(1250);
  });
  it('入力の誤り', () => {
    expect(unitPrice({ ...U, excluded: 400000 }).error).toBeTruthy();
    expect(unitPrice({ ...U, annualHolidays: 365 }).error).toBeTruthy();
    expect(unitPrice({ ...U, type: 'hourly', hourly: 0 }).error).toBeTruthy();
  });
});

describe('割増の組み合わせと 60 時間超', () => {
  const h = { reg: 160 * 60, inOT: 0, ot: 0, ot60: 0, hol: 0, night: 0 };
  it('時間外 10 時間 × 1.25', () => {
    const r = calcPay(1750, { ...h, ot: 600 }, DEFAULT_RATES, false);
    expect(r.lines.find((l) => l.id === 'ot')!.amount).toBe(21875);
    expect(r.total).toBe(21875);
  });
  it('時間外 + 深夜 = 1.50 倍（1.25 + 0.25）', () => {
    const r = calcPay(1000, { ...h, ot: 60, night: 60 }, DEFAULT_RATES, false);
    expect(r.total).toBe(1500);
  });
  it('60 時間超 + 深夜 = 1.75 倍', () => {
    const r = calcPay(1000, { ...h, ot60: 60, night: 60 }, DEFAULT_RATES, false);
    expect(r.total).toBe(1750);
  });
  it('休日 + 深夜 = 1.60 倍', () => {
    const r = calcPay(1000, { ...h, hol: 60, night: 60 }, DEFAULT_RATES, false);
    expect(r.total).toBe(1600);
  });
  it('月 70 時間の時間外 = 60 × 1.25 + 10 × 1.5', () => {
    const r = calcPay(2000, { ...h, ot: 3600, ot60: 600 }, DEFAULT_RATES, false);
    expect(r.total).toBe(60 * 2500 + 10 * 3000);
  });
  it('法定内残業は 1.00 倍（会社で割増を付けるなら変えられる）、時給の人は所定内も', () => {
    expect(calcPay(1200, { ...h, inOT: 60 }, DEFAULT_RATES, false).total).toBe(1200);
    expect(calcPay(1200, { ...h, inOT: 60 }, { ...DEFAULT_RATES, inOT: 125 }, false).total).toBe(1500);
    const r = calcPay(1200, { ...h, reg: 600, ot: 60 }, DEFAULT_RATES, true);
    expect(r.baseTotal).toBe(12000);
    expect(r.total).toBe(13500);
  });
  it('1 円未満は四捨五入（50 銭は切り上げ）', () => {
    // 1001 円 × 0.5 時間 × 1.25 = 625.625 → 626
    expect(calcPay(1001, { ...h, ot: 30 }, DEFAULT_RATES, false).total).toBe(626);
    // 1000 × 1 分 × 1.25 ÷ 60 = 20.83 → 21
    expect(calcPay(1000, { ...h, ot: 1 }, DEFAULT_RATES, false).total).toBe(21);
    // 1002 × 0.25 h × 1.0 = 250.5 → 251
    expect(calcPay(1002, { ...h, inOT: 15 }, DEFAULT_RATES, false).total).toBe(251);
  });
});

describe('有給の付与日数（通常・比例の全区分と境界）', () => {
  it('区分の判定', () => {
    expect(kubunOf({ weekDays: 5, weekHours: 40, yearDays: 0 })).toBe('normal');
    expect(kubunOf({ weekDays: 4, weekHours: 30, yearDays: 0 })).toBe('normal');
    expect(kubunOf({ weekDays: 4, weekHours: 29.9, yearDays: 0 })).toBe(4);
    expect(kubunOf({ weekDays: 3, weekHours: 18, yearDays: 0 })).toBe(3);
    expect(kubunOf({ weekDays: 2, weekHours: 8, yearDays: 0 })).toBe(2);
    expect(kubunOf({ weekDays: 1, weekHours: 4, yearDays: 0 })).toBe(1);
    expect(kubunOf({ weekDays: 6, weekHours: 24, yearDays: 0 })).toBe('normal');
  });
  it('年間の日数の境界', () => {
    const y = (d: number) => kubunOf({ weekDays: 0, weekHours: 20, yearDays: d });
    expect([y(217), y(216), y(169), y(168), y(121), y(120), y(73), y(72), y(48), y(47)]).toEqual(['normal', 4, 4, 3, 3, 2, 2, 1, 1, 'none']);
  });
  it('付与日数の表', () => {
    const all = (k: Parameters<typeof grantDays>[0]) => [0, 1, 2, 3, 4, 5, 6, 7, 20].map((n) => grantDays(k, n));
    expect(all('normal')).toEqual([10, 11, 12, 14, 16, 18, 20, 20, 20]);
    expect(all(4)).toEqual([7, 8, 9, 10, 12, 13, 15, 15, 15]);
    expect(all(3)).toEqual([5, 6, 6, 8, 9, 10, 11, 11, 11]);
    expect(all(2)).toEqual([3, 4, 4, 5, 6, 6, 7, 7, 7]);
    expect(all(1)).toEqual([1, 2, 2, 2, 3, 3, 3, 3, 3]);
    expect(grantDays('none', 3)).toBe(0);
  });
  it('付与日（6 か月・その後 1 年ごと）と次の付与。付与日の当日に付く', () => {
    const g = grantsUntil('2024-04-01', 'normal', '2026-10-01');
    expect(g.grants.map((x) => [x.date, x.days])).toEqual([
      ['2024-10-01', 10],
      ['2025-10-01', 11],
      ['2026-10-01', 12],
    ]);
    expect(g.grants[0].expires).toBe('2026-10-01');
    expect(grantsUntil('2024-04-01', 'normal', '2026-09-30').next).toMatchObject({ date: '2026-10-01', days: 12 });
    expect(grantsUntil('2026-11-01', 'normal', '2026-12-01').grants).toEqual([]);
  });
});

const rec = (date: string, unit: LeaveRecord['unit'] = 'day', hours = 0): LeaveRecord => ({ id: date + unit, date, unit, hours, memo: '' });

describe('時効を考えた残り日数', () => {
  it('古い付与分から使い、2 年で消える', () => {
    // 2024-10-01 に 10 日、2025-10-01 に 11 日。2025 年に 3 日使う → 2024 年分は 7 日残ったまま 2026-10-01 に消える
    const recs = [rec('2025-01-10'), rec('2025-05-01'), rec('2025-11-20', 'half')];
    const b1 = balance('2024-04-01', 'normal', recs, 8, '2026-09-30');
    expect(b1.left).toBe(10 - 2.5 + 11);
    expect(b1.nextExpire).toEqual({ date: '2026-10-01', days: 7.5 });
    const b2 = balance('2024-04-01', 'normal', recs, 8, '2026-10-01');
    expect(b2.lost).toBe(7.5);
    expect(b2.left).toBe(11 + 12);
  });
  it('時間単位は 1 日の所定時間で割る・予定は別に数える・付与前の取得は超過', () => {
    const b = balance('2024-04-01', 'normal', [rec('2024-11-01', 'hour', 2), rec('2027-01-05')], 8, '2026-12-01');
    expect(b.left).toBeCloseTo(11 + 12, 5);
    expect(b.planned).toBe(1);
    expect(balance('2024-04-01', 'normal', [rec('2024-05-01')], 8, '2026-12-01').over).toBe(1);
  });
  it('記録していない分（priorUsed）を先に引く', () => {
    const b = balance('2024-04-01', 'normal', [], 8, '2026-12-01', 3);
    expect(b.left).toBe(11 + 12 - 3);
  });
  it('年 5 日の取得義務: 10 日以上付与された日から 1 年。時間単位は数えない', () => {
    const f = fiveDay('2024-04-01', 'normal', [rec('2025-10-10'), rec('2025-12-01', 'half'), rec('2026-01-05', 'hour', 4), rec('2026-09-01')], '2026-03-01')!;
    expect(f.start).toBe('2025-10-01');
    expect(f.deadline).toBe('2026-09-30');
    expect(f.taken).toBe(1.5);
    expect(f.planned).toBe(1);
    expect(f.need).toBe(3.5);
    // 週 3 日（6 日付与）は対象外。5.5 年で 10 日になると対象
    expect(fiveDay('2024-04-01', 3, [], '2026-12-01')).toBeNull();
    expect(fiveDay('2019-04-01', 3, [], '2025-09-30')!.grant.days).toBe(10);
  });
});

describe('時間外労働の上限', () => {
  it('原則の範囲内', () => {
    const r = checkLimits(Array.from({ length: 12 }, () => ({ ot: 30, hol: 0 })));
    expect(r.basic.every((c) => c.ok)).toBe(true);
    expect(r.yearOT).toBe(360);
  });
  it('特別条項: 100 時間未満・2〜6 か月平均 80・45 超は 6 回まで', () => {
    const m = Array.from({ length: 12 }, () => ({ ot: 40, hol: 0 }));
    m[3] = { ot: 90, hol: 10 };
    m[4] = { ot: 70, hol: 0 };
    const r = checkLimits(m);
    expect(r.special.find((c) => c.id === 'm100')!.ok).toBe(false);
    expect(r.special.find((c) => c.id === 'avg80')!.ok).toBe(false);
    expect(r.worstAvg).toEqual({ avg: 85, months: 2, end: 4 });
    const m2 = Array.from({ length: 12 }, (_, i) => ({ ot: i < 7 ? 50 : 20, hol: 0 }));
    expect(checkLimits(m2).special.find((c) => c.id === 't6')!.ok).toBe(false);
    expect(checkLimits(m2).basic[0].ok).toBe(false);
  });
});

describe('換算・最低賃金', () => {
  it('時給 ⇔ 月給 ⇔ 年収', () => {
    const b = { dailyHours: 8, daysPerMonth: 20, bonus: 0 };
    expect(convert('hourly', 1200, b)!.monthly).toBe(192000);
    expect(convert('monthly', 192000, b)!.hourly).toBe(1200);
    expect(convert('annual', 3000000, { ...b, bonus: 600000 })!.monthly).toBe(200000);
    expect(convert('hourly', 0, b)).toBeNull();
  });
  it('最低賃金との比較（除く手当を引く）', () => {
    const r = compareMinWage({ type: 'monthly', amount: 200000, excluded: 20000, dailyHours: 8, monthHours: 160, minWage: 1100 })!;
    expect(r.perHour).toBe(1125);
    expect(r.ok).toBe(true);
    expect(compareMinWage({ type: 'daily', amount: 8000, excluded: 0, dailyHours: 8, monthHours: 0, minWage: 1100 })!.ok).toBe(false);
  });
});

describe('保存データ', () => {
  it('壊れた値を直す・バックアップから戻せる', () => {
    const d = fixData({ version: 1, theme: 'x', days: { '2026-12-01': { start: '9:00', end: '18:00', kind: '法定休日' }, bad: {} }, leave: { records: [{ date: '2026-13-01' }, { date: '2026-12-01', unit: 'hour', hours: 3 }] } }, '2026-12-01');
    expect(d.theme).toBe('auto');
    expect(Object.keys(d.days)).toEqual(['2026-12-01']);
    expect(d.days['2026-12-01'].kind).toBe('legal');
    expect(d.leave.records).toHaveLength(1);
    expect(d.leave.records[0].hours).toBe(3);
    const back = restoreJson(backupJson(d), '2026-12-01')!;
    expect(back.days).toEqual(d.days);
    expect(restoreJson('{"x":1}', '2026-12-01')).toBeNull();
    expect(defaultData('2026-12-01').month).toBe('2026-12');
  });
});
