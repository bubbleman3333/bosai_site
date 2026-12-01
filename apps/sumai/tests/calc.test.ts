import { describe, expect, it } from 'vitest';
import {
  cheapest,
  chukaiFee,
  chukaiLimit,
  chukaiOver,
  hiwari,
  initialCosts,
  livingDefaults,
  movingEstimate,
  needIncome,
  occurrences,
  rentFromLiving,
  rentFromNenshu,
  rentFromTedori,
  savingHints,
  stayCost,
  sumikae,
  tenantShare,
  toM10,
  toYen,
  totalCost,
} from '../src/core/calc.ts';
import { daysInMonth, isLeap, parseYmd, yearDays } from '../src/core/date.ts';
import { emptyBukken } from '../src/core/store.ts';

const B = (o: Parameters<typeof emptyBukken>[0] = {}) => emptyBukken({ id: 'x', rent: 80000, kanri: 5000, ...o });

describe('日付', () => {
  it('うるう年（4 で割れる・100 で割れる年は平年・400 で割れる年はうるう年）', () => {
    expect([2024, 2025, 2028, 1900, 2000, 2100].map(isLeap)).toEqual([true, false, true, false, true, false]);
    expect(yearDays(2028)).toBe(366);
    expect(yearDays(2027)).toBe(365);
  });
  it('月の日数', () => {
    expect([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12].map((m) => daysInMonth(2027, m))).toEqual([31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]);
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(daysInMonth(2100, 2)).toBe(28);
  });
  it('存在しない日付は null', () => {
    expect(parseYmd('2027-02-29')).toBeNull();
    expect(parseYmd('2028-02-29')).toEqual({ y: 2028, m: 2, d: 29 });
    expect(parseYmd('2027-04-31')).toBeNull();
    expect(parseYmd('2027/04/01')).toBeNull();
    expect(parseYmd('')).toBeNull();
  });
});

describe('日割り家賃', () => {
  it('実日数: 3/15 入居は 17/31 日', () => {
    expect(hiwari(85000, '2027-03-15')).toEqual({ days: 17, dim: 31, amount: Math.floor((85000 * 17) / 31), full: false });
    expect(hiwari(85000, '2027-03-15')!.amount).toBe(46612);
  });
  it('2 月（平年 28 日・うるう年 29 日）', () => {
    expect(hiwari(84000, '2027-02-15')).toMatchObject({ days: 14, dim: 28, amount: 42000 });
    expect(hiwari(87000, '2028-02-15')).toMatchObject({ days: 15, dim: 29, amount: 45000 });
    expect(hiwari(87000, '2028-02-29')).toMatchObject({ days: 1, dim: 29, amount: 3000 });
  });
  it('1 日入居はその月まるごと・月末入居は 1 日分', () => {
    expect(hiwari(80000, '2027-04-01')).toEqual({ days: 30, dim: 30, amount: 80000, full: true });
    expect(hiwari(93000, '2027-01-31')).toMatchObject({ days: 1, amount: 3000 });
  });
  it('30 日で割る: 31 日の月でも 30 日を超えない', () => {
    expect(hiwari(90000, '2027-03-02', 'd30')).toMatchObject({ days: 30, amount: 90000 });
    expect(hiwari(90000, '2027-04-11', 'd30')).toMatchObject({ days: 20, amount: 60000 });
  });
  it('年額 ÷ 365（うるう年は 366）', () => {
    expect(hiwari(73000, '2027-06-21', 'y365')!.amount).toBe(Math.floor((73000 * 12 * 10) / 365));
    expect(hiwari(61000, '2028-06-21', 'y365')!.amount).toBe(Math.floor((61000 * 12 * 10) / 366));
  });
  it('入居日がないか不正なら null', () => {
    expect(hiwari(80000, '')).toBeNull();
    expect(hiwari(80000, '2027-13-01')).toBeNull();
  });
});

describe('仲介手数料', () => {
  it('上限: 家賃 1 か月＋消費税 10%（円未満切り捨て）', () => {
    expect(chukaiLimit(80000)).toBe(88000);
    expect(chukaiLimit(75555)).toBe(83110);
    expect(chukaiLimit(80000, 5)).toBe(44000);
    expect(chukaiLimit(75555, 5)).toBe(41555);
    expect(chukaiLimit(0)).toBe(0);
  });
  it('選び方ごとの額と、上限を超えた入力の判定（境界）', () => {
    expect(chukaiFee(B({ chukai: 'max' }))).toBe(88000);
    expect(chukaiFee(B({ chukai: 'half' }))).toBe(44000);
    expect(chukaiFee(B({ chukai: 'zero' }))).toBe(0);
    expect(chukaiFee(B({ chukai: 'yen', chukaiYen: 55000 }))).toBe(55000);
    expect(chukaiOver(B({ chukai: 'yen', chukaiYen: 88000 }))).toBe(false);
    expect(chukaiOver(B({ chukai: 'yen', chukaiYen: 88001 }))).toBe(true);
  });
});

describe('家賃の目安', () => {
  it('手取りから（25%・3 分の 1）と住宅手当', () => {
    expect(rentFromTedori(210000).map((r) => r.amount)).toEqual([52500, 70000]);
    expect(rentFromTedori(200000, 10000).map((r) => r.amount)).toEqual([60000, 76666]);
  });
  it('年収から（20・25・30% ÷ 12）', () => {
    expect(rentFromNenshu(3_600_000).map((r) => r.amount)).toEqual([60000, 75000, 90000]);
  });
  it('生活費から逆算・足りないとき', () => {
    const items = livingDefaults('one');
    const living = Object.values(items).reduce((a, b) => a + b, 0);
    expect(rentFromLiving(200000, items, 20000)).toEqual({ living, rest: 200000 - living - 20000, ok: true });
    expect(rentFromLiving(100000, items, 20000).ok).toBe(false);
    expect(livingDefaults('two').food).toBeGreaterThan(items.food);
  });
  it('家賃から必要な収入', () => {
    expect(needIncome(70000)).toEqual({ tedoriThird: 210000, tedoriQuarter: 280000, nenshuShinsa: 2_520_000 });
  });
  it('入力の正規化', () => {
    expect(toYen('80,000円')).toBe(80000);
    expect(toYen(-5)).toBe(0);
    expect(toYen('abc')).toBe(0);
    expect(toYen(1.9)).toBe(1);
    expect(toM10('1.5')).toBe(15);
    expect(toM10('0')).toBe(0);
  });
});

describe('初期費用', () => {
  it('内訳と合計（3/15 入居・前家賃あり）', () => {
    const r = initialCosts(B({ moveIn: '2027-03-15' }));
    const get = (id: string) => r.lines.find((l) => l.id === id)!.amount;
    expect(get('shiki')).toBe(80000);
    expect(get('reikin')).toBe(80000);
    expect(get('chukai')).toBe(88000);
    expect(get('mae')).toBe(85000);
    expect(get('hiwari')).toBe(46612);
    expect(get('hosho')).toBe(42500);
    expect(r.total).toBe(80000 + 80000 + 88000 + 85000 + 46612 + 42500 + 20000 + 16500);
    expect(r.months).toBe(5.7);
  });
  it('保証料を円で指定・フリーレント・敷金 1.5 か月', () => {
    const r = initialCosts(B({ hoshoYen: 30000, free: 1, shikiM10: 15, reikinM10: 0, chukai: 'zero' }));
    const get = (id: string) => r.lines.find((l) => l.id === id)!.amount;
    expect(get('hosho')).toBe(30000);
    expect(get('shiki')).toBe(120000);
    expect(get('free')).toBe(-85000);
    expect(r.total).toBe(120000 + 85000 + 30000 + 20000 + 16500 - 85000);
  });
  it('ヒントは断定せず、該当するものだけ', () => {
    const ids = savingHints(B({ chukai: 'half', reikinM10: 0, kasai: 0, moveIn: '2027-04-01', free: 1 })).map((h) => h.id);
    expect(ids).toEqual([]);
    expect(savingHints(B({ moveIn: '2027-04-10' })).map((h) => h.id)).toEqual(['reikin', 'chukai', 'kasai', 'moveIn', 'free']);
  });
});

describe('住む年数での総額', () => {
  it('回数の数え方（ちょうど満了で退去なら更新しない）', () => {
    expect(occurrences(24, 24, 24)).toBe(0);
    expect(occurrences(25, 24, 24)).toBe(1);
    expect(occurrences(48, 24, 24)).toBe(1);
    expect(occurrences(49, 24, 24)).toBe(2);
    expect(occurrences(12, 12, 12)).toBe(0);
    expect(occurrences(13, 12, 12)).toBe(1);
    expect(occurrences(10, 0, 24)).toBe(1);
  });
  it('4 年（48 か月）: 更新 1 回・保証 3 回・火災保険 1 回', () => {
    const b = B({ moveIn: '2027-04-01' });
    const t = totalCost(b, 48);
    expect(t.initial).toBe(initialCosts(b).total);
    expect(t.rentPaid).toBe(85000 * 46);
    expect(t.koushin).toBe(80000);
    expect(t.hosho).toBe(30000);
    expect(t.kasai).toBe(20000);
    expect(t.total).toBe(t.initial + t.rentPaid + 80000 + 30000 + 20000);
    expect(t.perMonth).toBe(Math.floor(t.total / 48));
  });
  it('0 か月・前家賃なし', () => {
    expect(totalCost(B(), 0).perMonth).toBe(0);
    expect(totalCost(B({ mae: false }), 12).rentPaid).toBe(85000 * 12);
  });
  it('比較: 月額が安くても初期費用が高いと、短期では逆転する', () => {
    const a = B({ id: 'a', rent: 70000, kanri: 0, shikiM10: 20, reikinM10: 20 });
    const c = B({ id: 'c', rent: 74000, kanri: 0, shikiM10: 0, reikinM10: 0 });
    expect(cheapest([a, c], 12)).toBe('c');
    expect(cheapest([a, c], 120)).toBe('a');
    expect(cheapest([], 12)).toBeNull();
  });
});

describe('引っ越し費用（一般的な目安）', () => {
  it('単身・近距離・通常期 / 繁忙期は高く', () => {
    expect(movingEstimate({ distance: 'd15', people: 'p1', load: 'normal', busy: false })).toEqual({ min: 30000, max: 55000 });
    const busy = movingEstimate({ distance: 'd15', people: 'p1', load: 'normal', busy: true });
    expect(busy).toEqual({ min: 39000, max: 110000 });
    const few = movingEstimate({ distance: 'dfar', people: 'p4', load: 'many', busy: false });
    expect(few.min).toBeGreaterThan(240000);
  });
});

describe('住み続ける・住み替え', () => {
  const cur = { rent: 90000, kanri: 5000, koushinM10: 10, cycleY: 2, jimu: 0, hoshoRenew: 10000, kasai: 20000, nextIn: 6 };
  it('住み続ける費用（次の更新が 6 か月後・4 年）', () => {
    const s = stayCost(cur, 48);
    expect(s.renewals).toBe(2);
    expect(s.total).toBe(95000 * 48 + 2 * 90000 + 2 * 20000 + 3 * 10000);
  });
  it('住み替え: 安い部屋なら損益分岐の月数が出る', () => {
    const nb = B({ rent: 75000, kanri: 5000, moveIn: '2027-04-01' });
    const r = sumikae(cur, nb, 48, 60000, 30000);
    expect(r.diffMonthly).toBe(15000);
    expect(r.oneTime).toBe(initialCosts(nb).total + 90000);
    expect(r.breakeven).toBe(Math.ceil(r.oneTime / 15000));
    expect(r.diff).toBe(r.moveTotal - r.stay.total);
    expect(sumikae(cur, B({ rent: 100000 }), 48, 0, 0).breakeven).toBeNull();
  });
});

describe('退去費用（経過年数）', () => {
  it('クロス 6 年: 0 年は全額・3 年で半分・6 年以上は 1 円', () => {
    expect(tenantShare(60000, 6, 0)).toBe(60000);
    expect(tenantShare(60000, 6, 36)).toBe(30000);
    expect(tenantShare(60000, 6, 72)).toBe(1);
    expect(tenantShare(60000, 6, 100)).toBe(1);
    expect(tenantShare(60000, 6, 36, 50)).toBe(15000);
  });
  it('経過年数を考えない項目と 0 円', () => {
    expect(tenantShare(20000, 0, 100)).toBe(20000);
    expect(tenantShare(0, 6, 0)).toBe(0);
  });
});
