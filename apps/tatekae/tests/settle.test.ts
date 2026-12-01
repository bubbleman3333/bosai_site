import { describe, expect, it } from 'vitest';
import {
  EXACT_LIMIT,
  allocate,
  balances,
  expenseShares,
  expenseTotal,
  groupTotal,
  memberInUse,
  minTransfers,
  participants,
  rateOf,
  settlementPlan,
  validateExpense,
} from '../src/lib/settle.ts';
import type { Expense, Group, Split, Transfer } from '../src/lib/types.ts';

const sum = (r: Record<string, number>) => Object.values(r).reduce((s, v) => s + v, 0);

function group(over: Partial<Group> = {}): Group {
  return {
    id: 'g1',
    name: 'テスト',
    base: 'JPY',
    currencies: [],
    members: ['a', 'b', 'c', 'd'].map((id) => ({ id, name: id.toUpperCase() })),
    expenses: [],
    settlements: [],
    unit: 1,
    remainder: 'payer',
    createdAt: 0,
    updatedAt: 0,
    ...over,
  };
}

function exp(payerId: string, amount: number, split: Split | string[], over: Partial<Expense> = {}): Expense {
  return {
    id: `e${Math.random()}`,
    payerId,
    amount,
    currency: 'JPY',
    memo: '',
    date: '2026-12-01',
    split: Array.isArray(split) ? { mode: 'equal', memberIds: split } : split,
    ...over,
  };
}

/** 送金を適用して全員 0 になるか */
function applyTransfers(nets: Record<string, number>, ts: Transfer[]) {
  const n = { ...nets };
  for (const t of ts) {
    expect(t.amount).toBeGreaterThan(0);
    n[t.from] += t.amount;
    n[t.to] -= t.amount;
  }
  return n;
}

/** 総当たりで最少送金回数（= 0 でない人数 − 合計 0 に分けられる最大のかたまり数） */
function bruteMin(values: number[]): number {
  const xs = values.filter((v) => v !== 0);
  let best = 0;
  const rec = (rest: number[], count: number) => {
    if (rest.length === 0) {
      best = Math.max(best, count);
      return;
    }
    const [first, ...others] = rest;
    const m = others.length;
    for (let mask = 0; mask < 1 << m; mask++) {
      let s = first;
      const inSet: number[] = [];
      const out: number[] = [];
      others.forEach((v, i) => ((mask >> i) & 1 ? (s += v, inSet.push(v)) : out.push(v)));
      if (s === 0) rec(out, count + 1);
    }
  };
  rec(xs, 0);
  return xs.length - best;
}

describe('allocate（配分と端数）', () => {
  it('均等に割り切れる', () => {
    expect(allocate(3000, [['a', 1], ['b', 1], ['c', 1]])).toEqual({ a: 1000, b: 1000, c: 1000 });
  });

  it('1 円単位: 端数は負担する人へ', () => {
    expect(allocate(1000, [['a', 1], ['b', 1], ['c', 1]], 1, 'b')).toEqual({ a: 333, b: 334, c: 333 });
  });

  it('1 円単位・負担者なし: 先頭から 1 円ずつ', () => {
    expect(allocate(1001, [['a', 1], ['b', 1], ['c', 1]])).toEqual({ a: 334, b: 334, c: 333 });
  });

  it('10 円単位: 各自は 10 円の倍数、残りは負担者', () => {
    const r = allocate(1000, [['a', 1], ['b', 1], ['c', 1]], 10, 'a');
    expect(r).toEqual({ a: 340, b: 330, c: 330 });
    expect(sum(r)).toBe(1000);
  });

  it('100 円単位: 負担者なしなら 100 円ずつ配り、最後の端数は次の人', () => {
    const r = allocate(1050, [['a', 1], ['b', 1], ['c', 1]], 100);
    // 1 人 300（= floor(350/100)*100）、残り 150 → a に 100、b に 50
    expect(r).toEqual({ a: 400, b: 350, c: 300 });
    expect(sum(r)).toBe(1050);
  });

  it('負担者が対象外なら最大剰余法', () => {
    expect(allocate(100, [['a', 1], ['b', 1], ['c', 1]], 1, 'zzz')).toEqual({ a: 34, b: 33, c: 33 });
  });

  it('比率: 2:1:1', () => {
    expect(allocate(1000, [['a', 2], ['b', 1], ['c', 1]])).toEqual({ a: 500, b: 250, c: 250 });
  });

  it('比率: 端数は剰余の大きい人から（同じなら先の人）', () => {
    // 1000 * 1/3 = 333.33, 1000 * 2/3 = 666.67 → 剰余が大きい b に 1
    expect(allocate(1000, [['a', 1], ['b', 2]])).toEqual({ a: 333, b: 667 });
  });

  it('小数の比率', () => {
    const r = allocate(999, [['a', 1.5], ['b', 1], ['c', 0.5]]);
    expect(sum(r)).toBe(999);
    expect(r.a).toBeGreaterThan(r.b);
    expect(r.b).toBeGreaterThan(r.c);
  });

  it('重み 0 の人は含めない', () => {
    expect(allocate(100, [['a', 1], ['b', 0]])).toEqual({ a: 100 });
  });

  it('対象がいなければ空', () => {
    expect(allocate(100, [])).toEqual({});
    expect(allocate(100, [['a', 0]])).toEqual({});
  });

  it('0 円', () => {
    expect(allocate(0, [['a', 1], ['b', 1]])).toEqual({ a: 0, b: 0 });
  });

  it('負の額（返金）も合計が一致する', () => {
    const r = allocate(-100, [['a', 1], ['b', 1], ['c', 1]]);
    expect(sum(r)).toBe(-100);
  });

  it('整数でない総額はエラー', () => {
    expect(() => allocate(10.5, [['a', 1]])).toThrow();
  });

  it('ランダムな入力でも合計は必ず一致し、各自の差は単位以内', () => {
    let seed = 7;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    for (let k = 0; k < 500; k++) {
      const n = 1 + Math.floor(rnd() * 8);
      const total = Math.floor(rnd() * 100000);
      const unit = [1, 10, 100][Math.floor(rnd() * 3)];
      const ws = Array.from({ length: n }, (_, i) => [`m${i}`, 1] as [string, number]);
      const bearer = rnd() < 0.5 ? null : `m${Math.floor(rnd() * n)}`;
      const r = allocate(total, ws, unit, bearer);
      expect(sum(r)).toBe(total);
      if (bearer === null) {
        const vals = Object.values(r);
        expect(Math.max(...vals) - Math.min(...vals)).toBeLessThanOrEqual(unit);
      } else {
        for (const [id, v] of Object.entries(r)) if (id !== bearer) expect(v % unit).toBe(0);
      }
    }
  });
});

describe('expenseShares（立替 1 件の負担）', () => {
  it('均等割り・端数は立て替えた人', () => {
    const g = group();
    expect(expenseShares(exp('a', 1000, ['a', 'b', 'c']), g)).toEqual({ a: 334, b: 333, c: 333 });
  });

  it('立て替えた人が対象外なら自動で配る', () => {
    const g = group();
    expect(expenseShares(exp('d', 1000, ['a', 'b', 'c']), g)).toEqual({ a: 334, b: 333, c: 333 });
  });

  it('グループの負担者設定（指定のメンバー）', () => {
    const g = group({ remainder: 'c' });
    expect(expenseShares(exp('a', 1000, ['a', 'b', 'c']), g)).toEqual({ a: 333, b: 333, c: 334 });
  });

  it('立替ごとの上書き', () => {
    const g = group({ remainder: 'c' });
    expect(expenseShares(exp('a', 1000, ['a', 'b', 'c'], { remainder: 'b' }), g)).toEqual({ a: 333, b: 334, c: 333 });
    expect(expenseShares(exp('a', 1000, ['a', 'b', 'c'], { remainder: 'auto' }), g)).toEqual({ a: 334, b: 333, c: 333 });
  });

  it('100 円単位で切りのよい額に', () => {
    const g = group({ unit: 100 });
    // 4 人で 10,000 円 → 2,500 円ずつ（割り切れる）
    expect(expenseShares(exp('a', 10000, ['a', 'b', 'c', 'd']), g)).toEqual({ a: 2500, b: 2500, c: 2500, d: 2500 });
    // 3 人で 10,000 円 → 3,300 円ずつ、立て替えた人が 3,400 円
    expect(expenseShares(exp('a', 10000, ['a', 'b', 'c']), g)).toEqual({ a: 3400, b: 3300, c: 3300 });
  });

  it('金額指定はそのまま（単位で丸めない）', () => {
    const g = group({ unit: 100 });
    const e = exp('a', 5000, { mode: 'amount', shares: { a: 1234, b: 2000, c: 1766 } });
    expect(expenseShares(e, g)).toEqual({ a: 1234, b: 2000, c: 1766 });
  });

  it('比率指定', () => {
    const g = group();
    const e = exp('a', 9000, { mode: 'ratio', weights: { a: 2, b: 1 } });
    expect(expenseShares(e, g)).toEqual({ a: 6000, b: 3000 });
  });

  it('同じメンバーの重複指定は 1 回として数える', () => {
    const g = group();
    expect(expenseShares(exp('a', 1000, ['a', 'a', 'b']), g)).toEqual({ a: 500, b: 500 });
  });

  describe('外貨', () => {
    const g = group({ currencies: [{ code: 'USD', rate: 151.23 }, { code: 'KRW', rate: 0.108 }] });

    it('ドル → 円（セントで持ち、円に四捨五入）', () => {
      const e = exp('a', 1999, ['a', 'b'], { currency: 'USD' }); // $19.99
      expect(expenseTotal(e, g)).toBe(3023); // 19.99 × 151.23 = 3023.0877
      expect(sum(expenseShares(e, g))).toBe(3023);
    });

    it('ウォン → 円', () => {
      const e = exp('b', 45000, ['a', 'b', 'c'], { currency: 'KRW' });
      expect(expenseTotal(e, g)).toBe(4860);
      expect(expenseShares(e, g)).toEqual({ a: 1620, b: 1620, c: 1620 });
    });

    it('外貨の金額指定: 換算後も合計が一致', () => {
      const e = exp('a', 1000, { mode: 'amount', shares: { a: 333, b: 333, c: 334 } }, { currency: 'USD' });
      const r = expenseShares(e, g);
      expect(sum(r)).toBe(expenseTotal(e, g));
    });

    it('基準通貨がドルのグループ（円をドルへ）', () => {
      const gu = group({ base: 'USD', currencies: [{ code: 'JPY', rate: 0.0066 }] });
      const e = exp('a', 10000, ['a', 'b', 'c'], { currency: 'JPY' }); // 10,000 円 = $66.00
      expect(expenseTotal(e, gu)).toBe(6600);
      expect(expenseShares(e, gu)).toEqual({ a: 2200, b: 2200, c: 2200 });
    });

    it('レート未設定はエラー', () => {
      const e = exp('a', 100, ['a'], { currency: 'EUR' });
      expect(rateOf(g, 'EUR')).toBeNull();
      expect(() => expenseTotal(e, g)).toThrow(/EUR/);
    });

    it('レートが 0 以下は未設定扱い', () => {
      expect(rateOf(group({ currencies: [{ code: 'USD', rate: 0 }] }), 'USD')).toBeNull();
    });
  });
});

describe('validateExpense', () => {
  const g = group({ currencies: [{ code: 'USD', rate: 150 }] });

  it('正しい入力はエラーなし', () => {
    expect(validateExpense(exp('a', 1000, ['a', 'b']), g)).toEqual([]);
  });

  it('各種エラー', () => {
    expect(validateExpense(exp('x', 1000, ['a']), g)).toContain('立て替えた人を選んでください');
    expect(validateExpense(exp('a', 0, ['a']), g)).toContain('金額を正しく入力してください');
    expect(validateExpense(exp('a', 100, []), g)).toContain('対象のメンバーを 1 人以上選んでください');
    expect(validateExpense(exp('a', 100, ['zz']), g)).toContain('メンバーにいない人が含まれています');
    expect(validateExpense(exp('a', 100, ['a'], { currency: 'EUR' }), g)).toContain('この通貨の換算レートを設定してください');
    expect(validateExpense(exp('a', 100, ['a'], { date: '' }), g)).toContain('日付を入力してください');
    expect(validateExpense(exp('a', 100, { mode: 'amount', shares: { a: 50, b: 40 } }), g)).toContain('各自の金額の合計が総額と一致しません');
    expect(validateExpense(exp('a', 100, { mode: 'amount', shares: { a: 50.5, b: 49.5 } }), g)).toContain('各自の金額を正しく入力してください');
    expect(validateExpense(exp('a', 100, { mode: 'ratio', weights: { a: -1, b: 2 } }), g)).toContain('比率は 0 以上の数で入力してください');
    expect(validateExpense(exp('a', 100, { mode: 'ratio', weights: { a: 0, b: 0 } }), g)).toContain('対象のメンバーを 1 人以上選んでください');
  });
});

describe('balances（収支）', () => {
  it('払った − 負担', () => {
    const g = group({ expenses: [exp('a', 3000, ['a', 'b', 'c']), exp('b', 600, ['a', 'b', 'c'])] });
    const bs = Object.fromEntries(balances(g).map((b) => [b.memberId, b]));
    expect(bs.a).toMatchObject({ paid: 3000, owed: 1200, net: 1800 });
    expect(bs.b).toMatchObject({ paid: 600, owed: 1200, net: -600 });
    expect(bs.c).toMatchObject({ paid: 0, owed: 1200, net: -1200 });
    expect(bs.d).toMatchObject({ paid: 0, owed: 0, net: 0 });
    expect(balances(g).reduce((s, b) => s + b.net, 0)).toBe(0);
  });

  it('精算済みの送金を反映', () => {
    const g = group({
      expenses: [exp('a', 3000, ['a', 'b', 'c'])],
      settlements: [{ id: 's', from: 'b', to: 'a', amount: 1000, date: '2026-12-01' }],
    });
    const bs = Object.fromEntries(balances(g).map((b) => [b.memberId, b.net]));
    expect(bs).toEqual({ a: 1000, b: 0, c: -1000, d: 0 });
    expect(settlementPlan(g).transfers).toEqual([{ from: 'c', to: 'a', amount: 1000 }]);
  });

  it('換算できない立替・いない人の立替は飛ばす', () => {
    const g = group({ expenses: [exp('a', 100, ['a', 'b'], { currency: 'EUR' }), exp('zz', 100, ['a'])] });
    expect(balances(g).every((b) => b.net === 0)).toBe(true);
    expect(groupTotal(g)).toBe(100);
  });

  it('対象から消えたメンバー分は立て替えた人が持ち、合計 0 を保つ', () => {
    const g = group({ expenses: [exp('a', 300, ['a', 'b', 'ghost'])] });
    const total = balances(g).reduce((s, b) => s + b.net, 0);
    expect(total).toBe(0);
  });

  it('いない人の精算記録は無視', () => {
    const g = group({ settlements: [{ id: 's', from: 'zz', to: 'a', amount: 10, date: '2026-12-01' }] });
    expect(balances(g).every((b) => b.net === 0)).toBe(true);
  });
});

describe('minTransfers（最少送金）', () => {
  it('精算なし', () => {
    expect(minTransfers([])).toEqual([]);
    expect(minTransfers([{ id: 'a', net: 0 }])).toEqual([]);
  });

  it('1 対 1', () => {
    expect(minTransfers([{ id: 'a', net: 500 }, { id: 'b', net: -500 }])).toEqual([{ from: 'b', to: 'a', amount: 500 }]);
  });

  it('合計が 0 でなければエラー', () => {
    expect(() => minTransfers([{ id: 'a', net: 1 }])).toThrow();
  });

  it('ペアで打ち消せるときは 2 回（貪欲法だと 3 回になる例）', () => {
    // a+5, b+3, c-3, d-5 → (a,d) (b,c) で 2 回
    const nets = [
      { id: 'a', net: 5 },
      { id: 'b', net: 3 },
      { id: 'c', net: -3 },
      { id: 'd', net: -5 },
    ];
    const ts = minTransfers(nets);
    expect(ts).toHaveLength(2);
    expect(ts).toEqual([
      { from: 'c', to: 'b', amount: 3 },
      { from: 'd', to: 'a', amount: 5 },
    ]);
  });

  it('貪欲法では最少にならない例でも最少', () => {
    // 6, 4, -5, -3, -2 → {6,-3,-2... }: 6=-(5)+... 4+(-2)... 最少は {4,-3,... } 等を総当たりで確認
    const vals = [6, 4, -5, -3, -2];
    const nets = vals.map((net, i) => ({ id: `m${i}`, net }));
    const ts = minTransfers(nets);
    expect(ts).toHaveLength(bruteMin(vals));
    const after = applyTransfers(Object.fromEntries(nets.map((x) => [x.id, x.net])), ts);
    expect(Object.values(after).every((v) => v === 0)).toBe(true);
  });

  it('ランダムな収支で、全員 0 になり、回数が総当たりの最少と一致', () => {
    let seed = 42;
    const rnd = () => ((seed = (seed * 1103515245 + 12345) % 2 ** 31) / 2 ** 31);
    for (let k = 0; k < 300; k++) {
      const n = 2 + Math.floor(rnd() * 7);
      // 打ち消し合いが起きやすいよう小さい値も混ぜる
      const vals = Array.from({ length: n - 1 }, () => Math.floor(rnd() * 21 - 10) * (rnd() < 0.5 ? 1 : 100));
      vals.push(-vals.reduce((s, v) => s + v, 0));
      const nets = vals.map((net, i) => ({ id: `m${i}`, net }));
      const ts = minTransfers(nets);
      const after = applyTransfers(Object.fromEntries(nets.map((x) => [x.id, x.net])), ts);
      expect(Object.values(after).every((v) => v === 0)).toBe(true);
      expect(ts.length).toBe(bruteMin(vals));
    }
  });

  it('人数が多いとき（上限超え）は貪欲法で人数−1 回以下', () => {
    const n = EXACT_LIMIT + 4;
    const vals = Array.from({ length: n }, (_, i) => (i % 2 ? -(i * 7 + 1) : i * 5 + 3));
    vals[n - 1] -= vals.reduce((s, v) => s + v, 0);
    const nets = vals.map((net, i) => ({ id: `m${i}`, net }));
    const ts = minTransfers(nets);
    expect(ts.length).toBeLessThanOrEqual(n - 1);
    const after = applyTransfers(Object.fromEntries(nets.map((x) => [x.id, x.net])), ts);
    expect(Object.values(after).every((v) => v === 0)).toBe(true);
  });

  it('上限ちょうどの人数でも計算できる', () => {
    const vals = Array.from({ length: EXACT_LIMIT }, (_, i) => (i < EXACT_LIMIT / 2 ? 100 + i : -(100 + i - EXACT_LIMIT / 2)));
    const ts = minTransfers(vals.map((net, i) => ({ id: `m${i}`, net })));
    // ちょうど打ち消し合う 8 組
    expect(ts).toHaveLength(EXACT_LIMIT / 2);
  });
});

describe('settlementPlan（全体）', () => {
  it('旅行の例: 外貨と円が混ざっても合計が合い、送金は最少', () => {
    const g = group({
      currencies: [{ code: 'TWD', rate: 4.7 }],
      expenses: [
        exp('a', 48000, ['a', 'b', 'c', 'd'], { memo: 'ホテル' }),
        exp('b', 2400, ['a', 'b', 'c', 'd'], { currency: 'TWD', memo: '夜市' }),
        exp('c', 9000, { mode: 'ratio', weights: { a: 1, b: 1, c: 1, d: 0 } }, { memo: 'タクシー' }),
        exp('d', 3000, { mode: 'amount', shares: { a: 1000, d: 2000 } }, { memo: 'おみやげ' }),
      ],
    });
    const plan = settlementPlan(g);
    expect(plan.total).toBe(48000 + 11280 + 9000 + 3000);
    expect(plan.balances.reduce((s, b) => s + b.net, 0)).toBe(0);
    const after = applyTransfers(Object.fromEntries(plan.balances.map((b) => [b.memberId, b.net])), plan.transfers);
    expect(Object.values(after).every((v) => v === 0)).toBe(true);
    expect(plan.transfers.length).toBe(bruteMin(plan.balances.map((b) => b.net)));
  });

  it('participants と memberInUse', () => {
    const e = exp('a', 100, { mode: 'ratio', weights: { b: 1, c: 0 } });
    expect(participants(e)).toEqual(['b']);
    const g = group({ expenses: [e] });
    expect(memberInUse(g, 'a')).toBe(true);
    expect(memberInUse(g, 'b')).toBe(true);
    expect(memberInUse(g, 'c')).toBe(false);
    expect(memberInUse(group({ settlements: [{ id: 's', from: 'd', to: 'a', amount: 1, date: '2026-12-01' }] }), 'd')).toBe(true);
  });
});
