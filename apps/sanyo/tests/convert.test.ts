import { describe, expect, it } from 'vitest';
import { addPct, beforePct, changePct, compareUnit, convertWage, daysInMonth, pctOf, prorate, ratioPct, splitByMonth, warikan } from '../src/lib/convert.ts';
import { rat, ratToString } from '../src/lib/num.ts';

const s = (r: { n: bigint; d: bigint } | null, d = 4) => (r ? ratToString(r, d) : null);

describe('時給⇔月給⇔年収', () => {
  it('時給 1,200 円・8 時間・20 日 → 月 192,000 円・年 2,304,000 円', () => {
    const r = convertWage({ amount: rat(1200n), unit: 'hourly', hoursPerDay: rat(8n), daysPerMonth: rat(20n), bonusMonths: rat(0n) });
    expect(s(r.monthly)).toBe('192000');
    expect(s(r.annual)).toBe('2304000');
    expect(s(r.daily)).toBe('9600');
    expect(s(r.hoursPerMonth)).toBe('160');
  });
  it('年収 500 万円・賞与 4 か月 → 月給 312,500 円', () => {
    const r = convertWage({ amount: rat(5_000_000n), unit: 'annual', hoursPerDay: rat(8n), daysPerMonth: rat(20n), bonusMonths: rat(4n) });
    expect(s(r.monthly)).toBe('312500');
    expect(s(r.hourly, 2)).toBe('1953.13');
  });
  it('7.5 時間・21.5 日のような小数も誤差なし', () => {
    const r = convertWage({ amount: rat(250_000n), unit: 'monthly', hoursPerDay: rat(15n, 2n), daysPerMonth: rat(43n, 2n), bonusMonths: rat(0n) });
    expect(s(r.hoursPerMonth)).toBe('161.25');
    expect(s(r.hourly, 6)).toBe('1550.387597');
  });
});

describe('日割り', () => {
  it('家賃 80,000 円の 10 日分（30 日の月）', () => {
    expect(prorate(80_000, 10, 30, 'floor')).toBe(26_666);
    expect(prorate(80_000, 10, 30, 'round')).toBe(26_667);
    expect(prorate(80_000, 10, 30, 'ceil')).toBe(26_667);
  });
  it('月の日数（うるう年）', () => {
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2100, 2)).toBe(28);
    expect(daysInMonth(2026, 12)).toBe(31);
  });
  it('月をまたぐ期間を月ごとに分ける', () => {
    expect(splitByMonth('2026-01-25', '2026-02-03')).toEqual([
      { y: 2026, m: 1, days: 7, dim: 31 },
      { y: 2026, m: 2, days: 3, dim: 28 },
    ]);
    expect(splitByMonth('2026-03-01', '2026-03-31')).toEqual([{ y: 2026, m: 3, days: 31, dim: 31 }]);
    expect(splitByMonth('2026-03-02', '2026-03-01')).toEqual([]);
    expect(splitByMonth('x', '2026-03-01')).toEqual([]);
  });
});

describe('％の計算', () => {
  it('30 は 120 の何％ → 25%', () => {
    expect(s(ratioPct(rat(30n), rat(120n)))).toBe('25');
    expect(ratioPct(rat(1n), rat(0n))).toBeNull();
  });
  it('80 → 100 は 25% 増、100 → 80 は 20% 減', () => {
    expect(s(changePct(rat(80n), rat(100n)))).toBe('25');
    expect(s(changePct(rat(100n), rat(80n)))).toBe('-20');
  });
  it('B の X％・X％ 増し・元の値', () => {
    expect(s(pctOf(rat(2500n), rat(8n)))).toBe('200');
    expect(s(addPct(rat(1000n), rat(-15n)))).toBe('850');
    expect(s(beforePct(rat(110n), rat(10n)))).toBe('100');
    expect(beforePct(rat(110n), rat(-100n))).toBeNull();
  });
});

describe('単価比較', () => {
  it('500g 198 円と 1kg 348 円 → 1kg が安い', () => {
    const r = compareUnit([
      { label: 'A', price: rat(198n), amount: rat(500n), count: rat(1n) },
      { label: 'B', price: rat(348n), amount: rat(1000n), count: rat(1n) },
    ]);
    expect(r[1].best).toBe(true);
    expect(r[0].best).toBe(false);
    expect(s(r[0].perUnit)).toBe('0.396');
    expect(s(r[0].diffPct, 2)).toBe('13.79');
    expect(s(r[1].diffPct)).toBe('0');
  });
  it('個数（6 本入り）も考える', () => {
    const r = compareUnit([
      { label: '1 本', price: rat(98n), amount: rat(500n), count: rat(1n) },
      { label: '6 本', price: rat(498n), amount: rat(500n), count: rat(6n) },
    ]);
    expect(r[1].best).toBe(true);
    expect(s(r[1].perUnit)).toBe('0.166');
  });
  it('内容量 0 は比較しない', () => {
    const r = compareUnit([{ label: 'x', price: rat(1n), amount: rat(0n), count: rat(1n) }]);
    expect(r[0].perUnit).toBeNull();
  });
});

describe('割り勘', () => {
  const one = [{ label: '全員', count: 3, weight10: 10 }];
  it('10,000 円を 3 人・100 円単位で多めに集める → 3,400 円、余り 200 円', () => {
    expect(warikan(10_000, one, 100, 'collect-more')).toMatchObject({ perPerson: [{ amount: 3400 }], collected: 10_200, diff: 200 });
  });
  it('少なめに集める → 3,300 円、不足 100 円', () => {
    expect(warikan(10_000, one, 100, 'organizer-pays')).toMatchObject({ perPerson: [{ amount: 3300 }], collected: 9_900, diff: -100 });
  });
  it('1 円単位でぴったり → 3,333 円、1 人だけ 3,334 円', () => {
    expect(warikan(10_000, one, 1, 'exact')).toMatchObject({ perPerson: [{ amount: 3333 }], collected: 10_000, diff: 0, exactExtra: 1 });
  });
  it('傾斜（上司 1.5 倍）', () => {
    const r = warikan(10_000, [
      { label: '上司', count: 1, weight10: 15 },
      { label: '部下', count: 2, weight10: 10 },
    ], 100, 'collect-more');
    expect(r.perPerson.map((p) => p.amount)).toEqual([4300, 2900]);
    expect(r.collected).toBe(10_100);
    expect(r.people).toBe(3);
  });
  it('人数 0', () => {
    expect(warikan(1000, [{ label: 'x', count: 0, weight10: 10 }], 100, 'collect-more').people).toBe(0);
  });
});
