import { describe, expect, it } from 'vitest';
import { addMonths, periodOf, shiftPeriod } from '../src/core/date.ts';
import { newBook } from '../src/core/defaults.ts';
import { evalExpr, parseYen, pressKey } from '../src/core/money.ts';
import { budgetSummary, byCategory, calendarGrid, dailyTotals, fixedSplit, frequent, lastManual, level, monthReview, monthSeries, sakidori, savingRate, suggestBudgets, yearSeries } from '../src/core/stats.ts';
import type { Book, Entry } from '../src/core/types.ts';

let n = 0;
const e = (date: string, amount: number, cat = 'food', o: Partial<Entry> = {}): Entry => ({ id: `t${n++}`, date, amount, kind: 'expense', cat, pay: 'cash', memo: '', at: n, ...o });
const book = (entries: Entry[], s: Partial<Book['settings']> = {}): Book => {
  const b = newBook('main', 'テスト');
  b.entries = entries;
  b.settings = { ...b.settings, ...s };
  return b;
};

describe('金額と電卓', () => {
  it.each([
    ['1200', 1200],
    ['1,200', 1200],
    ['¥1,200', 1200],
    ['１２００円', 1200],
    ['-500', -500],
    ['abc', null],
    ['', null],
  ])('parseYen %s', (s, v) => expect(parseYen(s)).toBe(v));

  it.each([
    ['1200', 1200],
    ['300+450', 750],
    ['1000-120', 880],
    ['3000÷3', 1000],
    ['198×3', 594],
    ['100+200×3', 700],
    ['(100+200)×3', 900],
    ['1000÷3', 333],
    ['100-200', null],
    ['10÷0', null],
    ['1+', null],
    ['0', null],
    ['１００＋２００', 300],
  ])('evalExpr %s', (s, v) => expect(evalExpr(s)).toBe(v));

  it('電卓のキー: 0 の連続・演算子の置き換え・00・削除・=', () => {
    let s = '';
    for (const k of ['0', '0', '5', '00', '+', '×', '3']) s = pressKey(s, k);
    expect(s).toBe('500×3');
    expect(pressKey(s, '=')).toBe('1500');
    expect(pressKey(s, '⌫')).toBe('500×');
    expect(pressKey('', '+')).toBe('');
    expect(pressKey('', '00')).toBe('0');
    expect(pressKey('123456789', '1')).toBe('123456789');
    expect(pressKey('12', 'C')).toBe('');
  });
});

describe('給料日から始まる月', () => {
  it('1 日始まりはふつうの暦の月', () => {
    const p = periodOf('2026-12-15', 1);
    expect(p).toMatchObject({ key: '2026-12', start: '2026-12-01', end: '2026-12-31', label: '2026年12月' });
  });
  it('25 日始まり: 25 日より前は前の月の 25 日から', () => {
    expect(periodOf('2026-12-10', 25)).toMatchObject({ key: '2026-11', start: '2026-11-25', end: '2026-12-24' });
    expect(periodOf('2026-12-25', 25)).toMatchObject({ key: '2026-12', start: '2026-12-25', end: '2027-01-24', label: '2026年12月25日〜1月24日' });
    expect(periodOf('2027-01-24', 25).key).toBe('2026-12');
  });
  it('31 日（月末）始まり: 短い月は月末から', () => {
    expect(periodOf('2027-02-28', 31)).toMatchObject({ start: '2027-02-28', end: '2027-03-30' });
    expect(periodOf('2027-03-15', 31)).toMatchObject({ start: '2027-02-28', end: '2027-03-30' });
    expect(periodOf('2027-03-31', 31)).toMatchObject({ start: '2027-03-31', end: '2027-04-29' });
  });
  it('年をまたいで前後にずらせる', () => {
    const p = periodOf('2027-01-05', 25);
    expect(p.start).toBe('2026-12-25');
    expect(shiftPeriod(p, -1, 25).start).toBe('2026-11-25');
    expect(shiftPeriod(p, 1, 25)).toMatchObject({ start: '2027-01-25', end: '2027-02-24' });
    expect(shiftPeriod(periodOf('2026-01-10', 1), -1, 1).key).toBe('2025-12');
  });
  it('addMonths は月末に丸める', () => {
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
  });
});

describe('予算・残り・1 日あたり', () => {
  it('残りを残りの日数（今日を含む）で割る', () => {
    const b = book([e('2026-12-01', 30000), e('2026-12-05', 20000), e('2026-11-30', 99999)], { budget: 150000 });
    const s = budgetSummary(b, '2026-12-11');
    expect(s.spent).toBe(50000);
    expect(s.remaining).toBe(100000);
    expect(s.daysLeft).toBe(21);
    expect(s.perDay).toBe(Math.floor(100000 / 21));
    expect(s.days).toBe(31);
    expect(s.level).toBe('ok');
    expect(s.forecast).toBe(Math.round((50000 / 11) * 31));
  });
  it('給料日始まりの月で数える', () => {
    const b = book([e('2026-11-24', 5000), e('2026-11-25', 1000), e('2026-12-24', 2000), e('2026-12-25', 7000)], { budget: 10000, monthStart: 25 });
    const s = budgetSummary(b, '2026-12-01');
    expect(s.spent).toBe(3000);
    expect(s.daysLeft).toBe(24);
  });
  it('使いすぎの段階', () => {
    expect(level(0, 0)).toBe('none');
    expect(level(5000, 10000)).toBe('ok');
    expect(level(8000, 10000)).toBe('warn');
    expect(level(10001, 10000)).toBe('over');
    // 3 割の時点で 5 割使っている → 注意
    expect(level(5000, 10000, 0.3)).toBe('warn');
    expect(level(3000, 10000, 0.3)).toBe('ok');
  });
  it('予算を超えたら 1 日あたりは 0、残りはマイナス', () => {
    const s = budgetSummary(book([e('2026-12-01', 12000)], { budget: 10000 }), '2026-12-02');
    expect(s.remaining).toBe(-2000);
    expect(s.perDay).toBe(0);
    expect(s.level).toBe('over');
  });
  it('予算なしなら収入 − 支出が残り', () => {
    const s = budgetSummary(book([e('2026-12-01', 3000), e('2026-12-01', 200000, 'salary', { kind: 'income' })]), '2026-12-01');
    expect(s.remaining).toBe(197000);
    expect(s.level).toBe('none');
  });
  it('カテゴリ別の予算と前月', () => {
    const b = book([e('2026-12-01', 30000, 'food'), e('2026-12-02', 9000, 'eatout'), e('2026-11-10', 25000, 'food')], { catBudget: { food: 25000, fun: 5000 } });
    const rows = byCategory(b, periodOf('2026-12-10', 1));
    expect(rows.map((r) => r.cat.id)).toEqual(['food', 'eatout', 'fun']);
    expect(rows[0]).toMatchObject({ spent: 30000, budget: 25000, remaining: -5000, level: 'over', prev: 25000 });
    expect(rows[2]).toMatchObject({ spent: 0, budget: 5000, level: 'ok' });
    expect(rows[0].ratio).toBeCloseTo(30000 / 39000);
  });
});

describe('集計', () => {
  const b = book([
    e('2026-12-01', 80000, 'rent'),
    e('2026-12-03', 6000, 'phone'),
    e('2026-12-03', 1200, 'food'),
    e('2026-12-20', 3800, 'food'),
    e('2026-12-25', 250000, 'salary', { kind: 'income' }),
    e('2026-11-02', 70000, 'food'),
    e('2026-01-02', 1000, 'food'),
  ]);
  const p = periodOf('2026-12-10', 1);
  it('固定費と変動費', () => {
    const f = fixedSplit(b, p);
    expect(f).toMatchObject({ fixed: 86000, variable: 5000 });
    expect(f.fixedRows.map((r) => r.cat.id)).toEqual(['rent', 'phone']);
  });
  it('貯金率', () => {
    expect(savingRate(250000, 91000)).toBeCloseTo(0.636, 3);
    expect(savingRate(0, 100)).toBeNull();
  });
  it('月ごと・年ごと', () => {
    const s = monthSeries(b, p, 3);
    expect(s.map((x) => x.period.key)).toEqual(['2026-10', '2026-11', '2026-12']);
    expect(s.map((x) => x.spent)).toEqual([0, 70000, 91000]);
    const y = yearSeries(b, 2026);
    expect(y[0].spent).toBe(1000);
    expect(y[11]).toMatchObject({ spent: 91000, income: 250000 });
  });
  it('カレンダー（月曜始まり）と日ごとの合計', () => {
    const g = calendarGrid(2026, 12);
    // 2026/12/1 は火曜
    expect(g[0]).toEqual([null, '2026-12-01', '2026-12-02', '2026-12-03', '2026-12-04', '2026-12-05', '2026-12-06']);
    expect(g.flat().filter(Boolean).length).toBe(31);
    const d = dailyTotals(b.entries, p.start, p.end);
    expect(d.get('2026-12-03')).toEqual({ spent: 7200, income: 0, n: 2 });
    expect(d.size).toBe(31);
  });
  it('よく使う項目と前回と同じ', () => {
    const list = [e('2026-12-01', 150, 'food', { memo: 'コーヒー' }), e('2026-12-02', 150, 'food', { memo: 'コーヒー' }), e('2026-12-02', 500, 'food'), e('2026-12-03', 150, 'food', { memo: 'コーヒー', recurId: 'r' })];
    expect(frequent(list, '2026-12-03')).toEqual([{ cat: 'food', amount: 150, memo: 'コーヒー', pay: 'cash', kind: 'expense', count: 2 }]);
    expect(lastManual(list)?.amount).toBe(500);
  });
  it('来月の予算の提案（3 か月平均を 1,000 円単位で切り上げ）', () => {
    const bb = book([e('2026-10-05', 30000), e('2026-11-05', 36000), e('2026-12-05', 33500), e('2026-12-06', 4000, 'fun')], { catBudget: { food: 25000 } });
    const s = suggestBudgets(bb, periodOf('2026-12-10', 1));
    const food = s.rows.find((r) => r.cat.id === 'food')!;
    expect(food.avg).toBe(33167);
    // 予算超え → 平均と予算の間
    expect(food.suggested).toBe(30000);
    expect(s.rows.find((r) => r.cat.id === 'fun')!.suggested).toBe(2000);
  });
  it('月末のふりかえり', () => {
    const bb = book([e('2026-12-05', 30000), e('2026-12-25', 200000, 'salary', { kind: 'income' }), e('2026-11-05', 20000)], { catBudget: { food: 25000 } });
    const r = monthReview(bb, periodOf('2026-12-10', 1), ['2026-11-30', '2026-12-01', '2026-12-02']);
    expect(r.over.map((x) => x.cat.id)).toEqual(['food']);
    expect(r).toMatchObject({ spent: 30000, income: 200000, prevSpent: 20000, daysLogged: 2 });
    expect(r.savingRate).toBeCloseTo(0.85);
  });
  it('先取り貯金', () => {
    expect(sakidori(250000, 15)).toMatchObject({ perMonth: 37500, yearly: 450000, usable: 212500, fiveYears: 2250000 });
    expect(sakidori(213333, 10, 400000, 30)).toMatchObject({ perMonth: 21300, perBonus: 120000, yearly: 21300 * 12 + 240000 });
  });
});
