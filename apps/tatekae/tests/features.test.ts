import { describe, expect, it } from 'vitest';
import { evalExpression, isExpression, parseAmountInput } from '../src/lib/money.ts';
import { applyRecurring, nextMonth, recurringFrom } from '../src/lib/recurring.ts';
import { categoryOf, guessCategory } from '../src/lib/categories.ts';
import { categoryTotals, dailyTotals, recentAmounts, recentMemos } from '../src/lib/stats.ts';
import { backupJson, mergeBackup, parseBackup } from '../src/lib/backup.ts';
import { decodeGroup, encodeGroup } from '../src/lib/share.ts';
import { transferMemo } from '../src/lib/shareText.ts';
import { duplicateGroup } from '../src/lib/group.ts';
import type { Expense, Group } from '../src/lib/types.ts';

function g(over: Partial<Group> = {}): Group {
  return {
    id: 'g1',
    name: '同居',
    base: 'JPY',
    currencies: [{ code: 'USD', rate: 150 }],
    members: [
      { id: 'a', name: 'A' },
      { id: 'b', name: 'B' },
    ],
    expenses: [],
    settlements: [],
    unit: 1,
    remainder: 'payer',
    createdAt: 0,
    updatedAt: 0,
    ...over,
  };
}
const ex = (over: Partial<Expense>): Expense => ({
  id: Math.random().toString(36),
  payerId: 'a',
  amount: 1000,
  currency: 'JPY',
  memo: '',
  date: '2026-11-01',
  split: { mode: 'equal', memberIds: ['a', 'b'] },
  ...over,
});

describe('電卓入力', () => {
  it('四則演算と優先順位・括弧・全角', () => {
    expect(evalExpression('1200+800')).toBe(2000);
    expect(evalExpression('3000×2÷3')).toBe(2000);
    expect(evalExpression('100+200*3')).toBe(700);
    expect(evalExpression('(500+700)*1.1')).toBeCloseTo(1320);
    expect(evalExpression('１２００＋８００')).toBe(2000);
    expect(evalExpression('1,200 + 800円')).toBe(2000);
    expect(evalExpression('-5+10')).toBe(5);
    expect(evalExpression('5-3-1')).toBe(1);
  });

  it('不正な式は null（eval しない）', () => {
    expect(evalExpression('1+')).toBeNull();
    expect(evalExpression('1/0')).toBeNull();
    expect(evalExpression('alert(1)')).toBeNull();
    expect(evalExpression('(1+2')).toBeNull();
    expect(evalExpression('')).toBeNull();
    expect(evalExpression('2**3')).toBeNull();
  });

  it('isExpression と parseAmountInput', () => {
    expect(isExpression('1200+800')).toBe(true);
    expect(isExpression('1200')).toBe(false);
    expect(isExpression('1,200')).toBe(false);
    expect(parseAmountInput('1200+800', 'JPY')).toBe(2000);
    expect(parseAmountInput('1000/3', 'JPY')).toBe(333);
    expect(parseAmountInput('10/3', 'USD')).toBe(333);
    expect(parseAmountInput('100-200', 'JPY')).toBeNull();
    expect(parseAmountInput('1,500', 'JPY')).toBe(1500);
  });
});

describe('定期支出', () => {
  it('nextMonth', () => {
    expect(nextMonth('2026-11')).toBe('2026-12');
    expect(nextMonth('2026-12')).toBe('2027-01');
  });

  it('立替から作り、まだの月だけ追加。今月はその日を過ぎてから', () => {
    const r = recurringFrom(ex({ memo: '家賃', amount: 80000, date: '2026-09-25', category: 'home' }), 'r1');
    expect(r).toMatchObject({ day: 25, lastMonth: '2026-09', category: 'home' });
    let n = 0;
    const base = g({ recurring: [r] });
    const after = applyRecurring(base, '2026-12-10', () => `x${n++}`);
    // 10 月・11 月の分（12 月 25 日はまだ）
    expect(after.expenses.map((e) => e.date)).toEqual(['2026-10-25', '2026-11-25']);
    expect(after.expenses.every((e) => e.recurringId === 'r1' && e.category === 'home' && e.amount === 80000)).toBe(true);
    expect(after.recurring![0].lastMonth).toBe('2026-11');
    // もう一度呼んでも増えない（同じオブジェクト）
    expect(applyRecurring(after, '2026-12-10')).toBe(after);
    // 25 日を過ぎると 12 月分
    expect(applyRecurring(after, '2026-12-25').expenses).toHaveLength(3);
  });

  it('日は 28 日まで、長く開かなくても 24 か月分まで', () => {
    expect(recurringFrom(ex({ date: '2026-01-31' })).day).toBe(28);
    const r = recurringFrom(ex({ date: '2020-01-01' }));
    expect(applyRecurring(g({ recurring: [r] }), '2026-12-01').expenses).toHaveLength(24);
    expect(applyRecurring(g(), '2026-12-01').expenses).toHaveLength(0);
  });
});

describe('カテゴリと集計', () => {
  it('メモからカテゴリを推測', () => {
    expect(guessCategory('夕食')).toBe('food');
    expect(guessCategory('タクシー')).toBe('transport');
    expect(guessCategory('ホテル 2 泊')).toBe('stay');
    expect(guessCategory('家賃')).toBe('home');
    expect(guessCategory('おみやげ')).toBe('shopping');
    expect(guessCategory('カラオケ')).toBe('fun');
    expect(guessCategory('なにか')).toBeUndefined();
    expect(categoryOf('nope').id).toBe('other');
  });

  it('カテゴリ別・日別（外貨は換算、換算できないものは除く）', () => {
    const grp = g({
      expenses: [
        ex({ memo: '夕食', amount: 3000, date: '2026-11-02' }),
        ex({ memo: 'タクシー', amount: 1000, currency: 'USD', date: '2026-11-01' }), // $10 = 1500 円
        ex({ memo: 'x', amount: 500, category: 'food', date: '2026-11-02' }),
        ex({ memo: 'y', amount: 100, currency: 'EUR' }),
      ],
    });
    expect(categoryTotals(grp)).toEqual([
      { id: 'food', total: 3500 },
      { id: 'transport', total: 1500 },
    ]);
    expect(dailyTotals(grp)).toEqual([
      { date: '2026-11-01', total: 1500, count: 1 },
      { date: '2026-11-02', total: 3500, count: 2 },
    ]);
  });

  it('最近のメモと金額', () => {
    const grp = g({ expenses: [ex({ memo: '昼', amount: 900 }), ex({ memo: '夜', amount: 3000 }), ex({ memo: '昼', amount: 900 }), ex({ memo: '', amount: 5, currency: 'USD' })] });
    expect(recentMemos(grp)).toEqual(['昼', '夜']);
    expect(recentAmounts(grp, 'JPY')).toEqual([900, 3000]);
    expect(recentAmounts(grp, 'USD')).toEqual([5]);
  });
});

describe('共有にカテゴリと定期支出が載る', () => {
  it('往復', async () => {
    const r = recurringFrom(ex({ memo: '家賃', amount: 80000, date: '2026-11-25', category: 'home' }), 'r1');
    const grp = g({ expenses: [ex({ memo: '夕食', category: 'food' }), ex({ memo: 'x', remainder: 'b' })], recurring: [r] });
    const back = await decodeGroup(await encodeGroup(grp));
    expect(back.expenses[0].category).toBe('food');
    expect(back.expenses[0].remainder).toBeUndefined();
    expect(back.expenses[1].remainder).toBe('m1');
    expect(back.recurring).toHaveLength(1);
    expect(back.recurring![0]).toMatchObject({ memo: '家賃', day: 25, lastMonth: '2026-11', category: 'home', payerId: 'm0' });
  });

  it('不明なカテゴリは捨てる', async () => {
    const back = await decodeGroup(await encodeGroup(g({ expenses: [ex({ category: 'zzz' })] })));
    expect(back.expenses[0].category).toBeUndefined();
  });
});

describe('バックアップと復元', () => {
  it('書き出し → 読みこみ → 統合（上限）', () => {
    const a = g({ id: 'g1', name: 'A' });
    const b = g({ id: 'g2', name: 'B', expenses: [ex({})] });
    const json = backupJson([a, b], new Date('2026-12-01T00:00:00Z'));
    const restored = parseBackup(json);
    expect(restored.map((x) => x.name)).toEqual(['A', 'B']);
    expect(restored[1].expenses).toHaveLength(1);

    const current = [g({ id: 'g1', name: '古い A', createdAt: 7 }), g({ id: 'g9', name: 'C' })];
    const m = mergeBackup(current, restored, 3);
    expect(m).toMatchObject({ replaced: 1, added: 1, skipped: 0 });
    expect(m.groups.map((x) => x.name)).toEqual(['A', 'C', 'B']);
    expect(m.groups[0].createdAt).toBe(7);
    expect(mergeBackup(current, restored, 2)).toMatchObject({ added: 0, skipped: 1 });
  });

  it('不正なファイル', () => {
    expect(() => parseBackup('xx')).toThrow(/JSON/);
    expect(() => parseBackup('{"app":"other"}')).toThrow(/バックアップファイルではありません/);
    expect(() => parseBackup(JSON.stringify({ app: 'tatekae-backup', v: 1, groups: [{ v: 1 }] }))).toThrow(/共有データ/);
  });
});

describe('その他', () => {
  it('送金メモ', () => {
    expect(transferMemo(g(), { from: 'b', to: 'a', amount: 1500 })).toBe('同居 の精算 1,500円（B→A）Tatekae');
  });

  it('グループの複製（記録は空、メンバー・通貨・設定・定期支出は引き継ぐ）', () => {
    const r = recurringFrom(ex({ memo: '家賃', date: '2026-11-25' }), 'r1');
    const src = g({ expenses: [ex({})], settlements: [{ id: 's', from: 'b', to: 'a', amount: 1, date: '2026-11-01' }], unit: 10, recurring: [r] });
    const d = duplicateGroup(src, '12 月', 100);
    expect(d.id).not.toBe(src.id);
    expect(d.name).toBe('12 月');
    expect(d.expenses).toEqual([]);
    expect(d.settlements).toEqual([]);
    expect(d.members).toEqual(src.members);
    expect(d.unit).toBe(10);
    expect(d.currencies).toEqual(src.currencies);
    expect(d.recurring![0].id).not.toBe('r1');
    expect(d.createdAt).toBe(100);
  });
});
