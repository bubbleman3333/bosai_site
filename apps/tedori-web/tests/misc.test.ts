import { describe, expect, it } from 'vitest';
import { DEFAULT_SHIPPING, PLATFORM_IDS } from '../src/core/config.ts';
import { batchToCsv, batchTotals, parseBatchText, splitCsvLine, type BatchRow } from '../src/core/batch.ts';
import { csvFileName, escapeCsvCell } from '../src/core/csv.ts';
import { EMPTY_FORM, decodeHash, encodeHash } from '../src/core/form.ts';
import { addEntry, historyToCsv, makeEntry, sanitizeHistory } from '../src/core/history.ts';
import { DEFAULT_SETTINGS, effectivePlatforms, sanitizeSettings } from '../src/core/settings.ts';
import { effectiveShipping, equivalentMethod, groupByService, methodsFor, sortByAmount } from '../src/core/shipping.ts';
import { parseAmountInput, parsePrice } from '../src/core/parsePrice.ts';

const platforms = effectivePlatforms(DEFAULT_SETTINGS);

describe('送料', () => {
  it('初期値はすべて「要確認」、各社にネコポス・ゆうパケット・宅急便コンパクト・60 サイズがある', () => {
    expect(DEFAULT_SHIPPING.every((s) => s.unverified)).toBe(true);
    expect(new Set(DEFAULT_SHIPPING.map((s) => s.id)).size).toBe(DEFAULT_SHIPPING.length);
    for (const pf of PLATFORM_IDS) {
      const kinds = methodsFor(DEFAULT_SHIPPING, pf).map((s) => s.kind);
      for (const k of ['nekopos', 'yupacket', 'compact', 'size60']) expect(kinds).toContain(k);
    }
  });
  it('設定で直した金額が使われ、「要確認」が外れる。不正な上書きは無視', () => {
    const list = effectiveShipping({ 'mercari-nekopos': 230, 'mercari-yupacket': -5 });
    const neko = list.find((s) => s.id === 'mercari-nekopos')!;
    expect(neko).toMatchObject({ amount: 230, unverified: false });
    expect(list.find((s) => s.id === 'mercari-yupacket')!.unverified).toBe(true);
  });
  it('同じ大きさの配送方法を他社から探す', () => {
    const neko = DEFAULT_SHIPPING.find((s) => s.id === 'mercari-nekopos')!;
    expect(equivalentMethod(DEFAULT_SHIPPING, neko, 'yahoo')!.id).toBe('yahoo-nekopos');
    expect(equivalentMethod(DEFAULT_SHIPPING, neko, 'mercari')).toBe(neko);
    const mini = DEFAULT_SHIPPING.find((s) => s.kind === 'post-mini')!;
    expect(equivalentMethod(DEFAULT_SHIPPING, mini, 'rakuma')).toBeUndefined();
  });
  it('安い順・サービスごとのまとまり', () => {
    const sorted = sortByAmount(methodsFor(DEFAULT_SHIPPING, 'mercari'));
    expect(sorted[0].amount).toBeLessThanOrEqual(sorted[1].amount);
    expect(groupByService(methodsFor(DEFAULT_SHIPPING, 'mercari')).map((g) => g.service)).toEqual(['ゆうゆうメルカリ便', 'らくらくメルカリ便']);
  });
});

describe('共有 URL（# より後ろ）', () => {
  it('往復できる', () => {
    const f = { ...EMPTY_FORM, pf: 'rakuma' as const, price: '3,000', cost: '1000', shipId: 'rakuma-nekopos', ship: '200', other: '50', sellerPays: false, target: '20', targetMode: 'pct' as const };
    const h = encodeHash('reverse', f);
    expect(h.startsWith('#v=reverse')).toBe(true);
    const d = decodeHash(h);
    expect(d.view).toBe('reverse');
    expect(d.form).toMatchObject({ pf: 'rakuma', price: '3000', cost: '1000', shipId: 'rakuma-nekopos', ship: '200', other: '50', sellerPays: false, target: '20', targetMode: 'pct' });
  });
  it('壊れた値・知らない値は無視する', () => {
    const d = decodeHash('#v=hack&pf=amazon&price=abc&cost=99999999&sid=<x>');
    expect(d.view).toBeUndefined();
    expect(d.form).toEqual({});
  });
});

describe('設定', () => {
  it('壊れた設定は初期値に戻す。料率と端数を上書きできる', () => {
    expect(sanitizeSettings(null)).toEqual(DEFAULT_SETTINGS);
    const s = sanitizeSettings({ fees: { rakuma: 45, mercari: 2000 }, rounding: { yahoo: 'ceil', mercari: 'x' }, ship: { a: 1, b: -1 }, defaultPf: 'yahoo' });
    expect(s.fees).toEqual({ rakuma: 45 });
    expect(s.rounding).toEqual({ yahoo: 'ceil' });
    expect(s.ship).toEqual({ a: 1 });
    const ps = effectivePlatforms(s);
    expect(ps.find((p) => p.id === 'rakuma')!.feePermille).toBe(45);
    expect(ps.find((p) => p.id === 'yahoo')!.rounding).toBe('ceil');
  });
});

describe('入力の読み取り', () => {
  it('全角・カンマ・円記号', () => {
    expect(parseAmountInput('１，５００', 0)).toBe(1500);
    expect(parseAmountInput('¥2,000円', 0)).toBe(2000);
    expect(parseAmountInput('', 7)).toBe(7);
    expect(parseAmountInput('1.5', 0)).toBeNaN();
    expect(parsePrice('3.5万円')).toBe(35000);
  });
});

describe('履歴・まとめて計算・CSV', () => {
  const r = { fee: 300, shipping: 210, payout: 2490, profit: 1490, marginPermille: 497, isLoss: false };
  it('履歴: 先頭に追加・上限・CSV（数式の無害化）', () => {
    let list = [] as ReturnType<typeof sanitizeHistory>;
    for (let i = 0; i < 5; i++) list = addEntry(list, makeEntry({ id: `h${i}`, now: new Date('2026-12-01T01:00:00Z'), platform: 'mercari', memo: i === 4 ? '=SUM(A1)' : `商品${i}`, price: 3000, cost: 1000, otherCost: 0, shipName: 'ネコポス', result: r }), 3);
    expect(list.map((e) => e.id)).toEqual(['h4', 'h3', 'h2']);
    const csv = historyToCsv(list, platforms);
    expect(csv.startsWith('﻿保存日時,')).toBe(true);
    expect(csv).toContain("'=SUM(A1)");
    expect(csv).toContain('メルカリ');
    expect(csv).toContain('49.7%');
    expect(sanitizeHistory([{ id: 1 }, ...list])).toHaveLength(3);
  });
  it('まとめて: 合計と赤字の数', () => {
    const rows: BatchRow[] = [
      { id: 'a', name: 'T シャツ', pf: 'mercari', price: 3000, cost: 1000, ship: 210, other: 0 },
      { id: 'b', name: '本', pf: 'yahoo', price: 500, cost: 400, ship: 175, other: 0 },
    ];
    const t = batchTotals(rows, platforms);
    expect(t).toMatchObject({ count: 2, price: 3500, fee: 325, ship: 385, payout: 2790, cost: 1400, profit: 1390, losses: 1 });
    const csv = batchToCsv(rows, platforms);
    expect(csv.split('\r\n')).toHaveLength(4);
    expect(csv).toContain('本,Yahoo!フリマ,500,25,175,300,400,0,-100,-20.0%');
  });
  it('貼り付けの読み取り（タブ区切り・CSV・見出し・出品先の列）', () => {
    let n = 0;
    const id = () => `r${n++}`;
    const rows = parseBatchText('商品名\t価格\t仕入れ\t送料\nワンピース\t3,000\t1000\t210\n"本, 文庫",500,100,175,10,ラクマ\n\n空行のあと\tabc\n', 'mercari', id);
    expect(rows).toEqual([
      { id: 'r0', name: 'ワンピース', pf: 'mercari', price: 3000, cost: 1000, ship: 210, other: 0 },
      { id: 'r1', name: '本, 文庫', pf: 'rakuma', price: 500, cost: 100, ship: 175, other: 10 },
    ]);
    expect(splitCsvLine('a,"b ""c""",d')).toEqual(['a', 'b "c"', 'd']);
  });
  it('CSV の部品', () => {
    expect(escapeCsvCell('-1')).toBe("'-1");
    expect(escapeCsvCell('a,b')).toBe('"a,b"');
    expect(csvFileName('batch', new Date(2026, 11, 1))).toBe('tedori-batch-20261201.csv');
  });
});

import { baseInput, resolveShip, switchShipForPlatform } from '../src/core/resolve.ts';

describe('送料の読みかえ', () => {
  it('同じ大きさの配送方法の料金で各社を計算。無いときは入力の金額で代用', () => {
    expect(resolveShip({ shipId: 'mercari-nekopos', ship: '' }, 'yahoo', DEFAULT_SHIPPING)).toMatchObject({ amount: 200, name: 'ネコポス', substituted: false });
    expect(resolveShip({ shipId: 'mercari-yupacket-post-mini', ship: '' }, 'rakuma', DEFAULT_SHIPPING)).toMatchObject({ amount: 160, substituted: true });
    expect(resolveShip({ shipId: 'manual', ship: '300' }, 'rakuma', DEFAULT_SHIPPING).amount).toBe(300);
    expect(resolveShip({ shipId: 'none', ship: '300' }, 'rakuma', DEFAULT_SHIPPING).amount).toBe(0);
  });
  it('出品先を変えたら配送方法も切り替える', () => {
    const f = { ...EMPTY_FORM, shipId: 'mercari-compact' };
    expect(switchShipForPlatform(f, 'rakuma', DEFAULT_SHIPPING).shipId).toBe('rakuma-compact');
    expect(switchShipForPlatform({ ...f, shipId: 'mercari-yupacket-post-mini' }, 'yahoo', DEFAULT_SHIPPING)).toEqual({ shipId: 'manual', ship: '160' });
  });
  it('不正な欄があると null', () => {
    expect(baseInput({ ...EMPTY_FORM, cost: 'abc' }, 'mercari', DEFAULT_SHIPPING)).toBeNull();
    expect(baseInput({ ...EMPTY_FORM, cost: '1,000' }, 'mercari', DEFAULT_SHIPPING)).toEqual({ cost: 1000, otherCost: 0, shipping: 0, sellerPaysShipping: true });
  });
});
