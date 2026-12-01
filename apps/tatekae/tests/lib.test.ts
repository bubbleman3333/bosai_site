import { describe, expect, it } from 'vitest';
import { convertMinor, currencyInfo, formatMoney, parseAmount, roundHalfUp, toInputString } from '../src/lib/money.ts';
import { HASH_KEY, LIMITS, decodeGroup, encodeGroup, fromBase64Url, pack, payloadFromHash, shareUrl, toBase64Url, unpack } from '../src/lib/share.ts';
import { expensesCsv } from '../src/lib/csv.ts';
import { lineShareUrl, shareText } from '../src/lib/shareText.ts';
import { FREE_GROUP_LIMIT, canCreateGroup, isPro } from '../src/lib/plan.ts';
import { STORAGE_KEY, loadGroups, saveGroups } from '../src/lib/storage.ts';
import { createGroup, upsert } from '../src/lib/group.ts';
import { newId, today } from '../src/lib/id.ts';
import { settlementPlan } from '../src/lib/settle.ts';
import type { Group } from '../src/lib/types.ts';

function sample(): Group {
  return {
    id: 'gabc123',
    name: '台湾旅行 2026',
    base: 'JPY',
    currencies: [{ code: 'TWD', rate: 4.72 }],
    members: [
      { id: 'x1', name: 'あおい' },
      { id: 'x2', name: 'けん' },
      { id: 'x3', name: 'みさき' },
    ],
    expenses: [
      { id: 'e1', payerId: 'x1', amount: 30000, currency: 'JPY', memo: 'ホテル, 2泊', date: '2026-11-20', split: { mode: 'equal', memberIds: ['x1', 'x2', 'x3'] } },
      { id: 'e2', payerId: 'x2', amount: 1500, currency: 'TWD', memo: '小籠包', date: '2026-11-21', split: { mode: 'ratio', weights: { x1: 1, x2: 2, x3: 1 } }, remainder: 'x3' },
      { id: 'e3', payerId: 'x3', amount: 5000, currency: 'JPY', memo: '=SUM(A1)', date: '2026-11-22', split: { mode: 'amount', shares: { x1: 2000, x2: 3000 } }, remainder: 'auto' },
    ],
    settlements: [{ id: 's1', from: 'x2', to: 'x1', amount: 1000, date: '2026-11-23' }],
    unit: 10,
    remainder: 'payer',
    createdAt: 1,
    updatedAt: 1764000000000,
  };
}

describe('money', () => {
  it('parseAmount: 全角・カンマ・円・小数', () => {
    expect(parseAmount('1,234', 'JPY')).toBe(1234);
    expect(parseAmount('１２３４円', 'JPY')).toBe(1234);
    expect(parseAmount('12.5', 'USD')).toBe(1250);
    expect(parseAmount('0.1', 'USD')).toBe(10);
    expect(parseAmount('19.99', 'USD')).toBe(1999);
    expect(parseAmount('10.5', 'JPY')).toBeNull();
    expect(parseAmount('1.234', 'USD')).toBeNull();
    expect(parseAmount('', 'JPY')).toBeNull();
    expect(parseAmount('-5', 'JPY')).toBeNull();
    expect(parseAmount('abc', 'JPY')).toBeNull();
    expect(parseAmount('99999999999999999999', 'JPY')).toBeNull();
  });

  it('formatMoney', () => {
    expect(formatMoney(1234, 'JPY')).toBe('1,234円');
    expect(formatMoney(-500, 'JPY')).toBe('-500円');
    expect(formatMoney(1999, 'USD')).toBe('$19.99');
    expect(formatMoney(45000, 'KRW')).toBe('₩45,000');
    expect(formatMoney(100, 'XYZ')).toBe('XYZ 1.00');
  });

  it('toInputString', () => {
    expect(toInputString(1234, 'JPY')).toBe('1234');
    expect(toInputString(1250, 'USD')).toBe('12.50');
  });

  it('convertMinor と roundHalfUp', () => {
    expect(convertMinor(100, 'JPY', 'JPY', 999)).toBe(100);
    expect(convertMinor(1, 'USD', 'JPY', 150)).toBe(2); // $0.01 × 150 = 1.5 → 2
    expect(roundHalfUp(2.5)).toBe(3);
    expect(roundHalfUp(1.005 * 1000)).toBe(1005);
    expect(roundHalfUp(-2.5)).toBe(-3);
    expect(currencyInfo('ABC').decimals).toBe(2);
  });
});

describe('share（URL 共有）', () => {
  it('圧縮→展開で同じ内容に戻る（ID は振り直し）', async () => {
    const g = sample();
    const payload = await encodeGroup(g);
    expect(payload).toMatch(/^[A-Za-z0-9_-]+$/);
    const back = await decodeGroup(payload, 99);
    expect(back.id).toBe(g.id);
    expect(back.name).toBe(g.name);
    expect(back.unit).toBe(10);
    expect(back.remainder).toBe('payer');
    expect(back.members.map((m) => m.name)).toEqual(['あおい', 'けん', 'みさき']);
    expect(back.expenses[1].remainder).toBe('m2');
    expect(back.expenses[2].remainder).toBe('auto');
    expect(back.expenses[0].remainder).toBeUndefined();
    expect(back.updatedAt).toBe(g.updatedAt);
    // 精算結果が一致すること（ID の違いを名前に置きかえて比較）
    const named = (x: Group) => {
      const n = Object.fromEntries(x.members.map((m) => [m.id, m.name]));
      return settlementPlan(x).transfers.map((t) => [n[t.from], n[t.to], t.amount]);
    };
    expect(named(back)).toEqual(named(g));
    expect(settlementPlan(back).total).toBe(settlementPlan(g).total);
  });

  it('URL の形とハッシュの取り出し', async () => {
    const url = await shareUrl(sample(), 'https://example.com/tatekae/?g=1#old');
    expect(url.startsWith(`https://example.com/tatekae/?g=1#${HASH_KEY}=`)).toBe(true);
    const payload = payloadFromHash(new URL(url).hash);
    expect(payload).not.toBeNull();
    expect((await decodeGroup(payload!)).name).toBe('台湾旅行 2026');
    expect(payloadFromHash('#other=1')).toBeNull();
    expect(payloadFromHash('')).toBeNull();
  });

  it('20 人・200 件でも URL が現実的な長さ', async () => {
    const g = sample();
    g.members = Array.from({ length: 20 }, (_, i) => ({ id: `x${i}`, name: `メンバー${i + 1}` }));
    g.expenses = Array.from({ length: 200 }, (_, i) => ({
      id: `e${i}`,
      payerId: `x${i % 20}`,
      amount: 1000 + i * 37,
      currency: 'JPY',
      memo: `ごはん${i}`,
      date: '2026-11-20',
      split: { mode: 'equal' as const, memberIds: g.members.map((m) => m.id) },
    }));
    const payload = await encodeGroup(g);
    expect(payload.length).toBeLessThan(LIMITS.payload);
    expect((await decodeGroup(payload)).expenses).toHaveLength(200);
  });

  it('壊れたデータは日本語のエラー', async () => {
    await expect(decodeGroup('!!!')).rejects.toThrow(/共有データ/);
    await expect(decodeGroup('AAAA')).rejects.toThrow(/共有データ/);
    await expect(decodeGroup('a'.repeat(LIMITS.payload + 1))).rejects.toThrow(/大きすぎ/);
    // 正しく圧縮された、でも中身が不正な JSON
    const bad = async (obj: unknown) => {
      const bytes = new TextEncoder().encode(JSON.stringify(obj));
      const cs = new Blob([bytes]).stream().pipeThrough(new CompressionStream('deflate-raw'));
      const out = new Uint8Array(await new Response(cs).arrayBuffer());
      return decodeGroup(toBase64Url(out));
    };
    await expect(bad({ v: 2 })).rejects.toThrow(/版/);
    await expect(bad(null)).rejects.toThrow(/形式/);
  });

  it('unpack は型と範囲を検査する', () => {
    const ok = pack(sample());
    expect(() => unpack({ ...ok, b: 'yen' })).toThrow(/グループ/);
    expect(() => unpack({ ...ok, u: 0 })).toThrow(/端数/);
    expect(() => unpack({ ...ok, m: Array(LIMITS.members + 1).fill('x') })).toThrow(/メンバー/);
    expect(() => unpack({ ...ok, m: ['x'.repeat(LIMITS.text + 1)] })).toThrow(/メンバー/);
    expect(() => unpack({ ...ok, c: [['USD', -1]] })).toThrow(/通貨/);
    expect(() => unpack({ ...ok, c: 'x' })).toThrow(/通貨/);
    expect(() => unpack({ ...ok, e: 'x' })).toThrow(/立替/);
    expect(() => unpack({ ...ok, s: 'x' })).toThrow(/精算済み/);
    expect(() => unpack({ ...ok, e: [[0, 100, 'JPY', '', '2026-01-01', 'q', [9]]] })).toThrow(/メンバーの番号/);
    expect(() => unpack({ ...ok, e: [[0, -1, 'JPY', '', '2026-01-01', 'q', [0]]] })).toThrow(/立替/);
    expect(() => unpack({ ...ok, e: [[0, 100, 'JPY', '', '2026-01-01', 'z', [0]]] })).toThrow(/割り方/);
    expect(() => unpack({ ...ok, e: [[0, 100, 'JPY', '', '2026-01-01', 'a', [[0, 1.5]]]] })).toThrow(/割り方/);
    expect(() => unpack({ ...ok, e: [[0, 100, 'JPY', '', '2026-01-01', 'r', [5]]] })).toThrow(/割り方/);
    expect(() => unpack({ ...ok, e: [[0]] })).toThrow(/立替/);
    expect(() => unpack({ ...ok, s: [[0, 1, 0, '2026-01-01']] })).toThrow(/精算済み/);
    expect(unpack({ ...ok, t: 'x' }, 5).updatedAt).toBe(5);
  });

  it('base64url', () => {
    const b = new Uint8Array([0, 250, 251, 252, 253, 254, 255]);
    expect(fromBase64Url(toBase64Url(b))).toEqual(b);
    expect(toBase64Url(b)).not.toMatch(/[+/=]/);
  });
});

describe('共有文・CSV', () => {
  it('shareText: 送金一覧と URL', () => {
    const g = sample();
    const text = shareText(g, 'https://example.com/#import=xx');
    expect(text).toContain('【台湾旅行 2026】の精算（Tatekae）');
    expect(text).toMatch(/→/);
    expect(text.endsWith('https://example.com/#import=xx')).toBe(true);
  });

  it('shareText: 記録なし・精算済み', () => {
    const g = sample();
    expect(shareText({ ...g, expenses: [], settlements: [] })).toContain('まだ立替の記録がありません');
    const plan = settlementPlan(g);
    const done = { ...g, settlements: [...g.settlements, ...plan.transfers.map((t, i) => ({ id: `z${i}`, ...t, date: '2026-11-30' }))] };
    expect(shareText(done)).toContain('精算はすべて終わっています');
  });

  it('LINE のリンク', () => {
    expect(lineShareUrl('a b&c')).toBe('https://line.me/R/share?text=a%20b%26c');
  });

  it('CSV: BOM、カンマのエスケープ、数式の無害化、合計', () => {
    const csv = expensesCsv(sample());
    expect(csv.startsWith('\uFEFF日付,カテゴリ,メモ,立て替えた人')).toBe(true);
    expect(csv).toContain('"ホテル, 2泊"');
    expect(csv).toContain("'=SUM(A1)");
    expect(csv).toContain('小籠包,けん,1500,TWD,7080,1770,3540,1770');
    expect(csv).toContain(',,けん,あおい,8460');
    expect(csv).toContain('精算,,払う人,受け取る人,金額(JPY)');
    expect(csv.split('\r\n').length).toBeGreaterThan(6);
  });
});

describe('plan・storage・group', () => {
  it('無料版は 3 グループまで', () => {
    expect(FREE_GROUP_LIMIT).toBe(3);
    expect(canCreateGroup(2, false)).toBe(true);
    expect(canCreateGroup(3, false)).toBe(false);
    expect(canCreateGroup(30, true)).toBe(true);
  });

  it('isPro', () => {
    expect(isPro({ getItem: () => '1' })).toBe(true);
    expect(isPro({ getItem: () => null })).toBe(false);
    expect(isPro({ getItem: () => { throw new Error('x'); } })).toBe(false);
    expect(isPro(null)).toBe(false);
  });

  it('保存と読みこみ', () => {
    const mem = new Map<string, string>();
    const st = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    expect(loadGroups(st)).toEqual([]);
    expect(saveGroups([sample()], st)).toBe(true);
    expect(loadGroups(st)[0].name).toBe('台湾旅行 2026');
    mem.set(STORAGE_KEY, '{broken');
    expect(loadGroups(st)).toEqual([]);
    mem.set(STORAGE_KEY, JSON.stringify({ groups: [{ nope: 1 }, sample()] }));
    expect(loadGroups(st)).toHaveLength(1);
    expect(saveGroups([], { setItem: () => { throw new Error('quota'); } })).toBe(false);
    expect(saveGroups([], null)).toBe(false);
  });

  it('createGroup と upsert', () => {
    const g = createGroup('  ', ['A', ' ', 'B '], 'USD', 5);
    expect(g.name).toBe('新しいグループ');
    expect(g.members.map((m) => m.name)).toEqual(['A', 'B']);
    expect(g.base).toBe('USD');
    const list = upsert([], g);
    expect(list).toHaveLength(1);
    const replaced = upsert(list, { ...g, name: '更新', createdAt: 999 });
    expect(replaced).toHaveLength(1);
    expect(replaced[0].name).toBe('更新');
    expect(replaced[0].createdAt).toBe(5);
  });

  it('newId と today', () => {
    expect(newId('g')).toMatch(/^g[0-9a-z]{6}$/);
    expect(today(new Date(2026, 0, 5))).toBe('2026-01-05');
  });
});
