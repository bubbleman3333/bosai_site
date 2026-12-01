import { describe, expect, it } from 'vitest';
import { addDays, addMonths, csvCell, jpDate, okaeshiCsv, okaeshiTiming, returnAmount, suggestRate, toCsv, totals, type OkaeshiRow } from '../src/lib/okaeshi.ts';
import { filterKiroku, kirokuCsv, kirokuTotals, norm, type KirokuEntry } from '../src/lib/kiroku.ts';

describe('お返しの金額（100 円単位に四捨五入）', () => {
  it.each([
    [10000, '1/2', 5000],
    [30000, '1/2', 15000],
    [5000, '1/2', 2500],
    [3000, '1/2', 1500],
    [10000, '1/3', 3300],
    [30000, '1/3', 10000],
    [5000, '1/3', 1700],
    [20000, '1/3', 6700],
    [50000, '1/4', 12500],
    [3333, '1/2', 1700],
    [1, '1/2', 0],
    [0, '1/2', 0],
    [-5000, '1/2', 0],
  ] as const)('%d × %s → %d', (a, r, x) => expect(returnAmount(a, r)).toBe(x));
  it('提案する割合（高額は少なめ）', () => {
    expect(suggestRate('koudengaeshi', 10000)).toBe('1/2');
    expect(suggestRate('koudengaeshi', 30000)).toBe('1/3');
    expect(suggestRate('uchiiwai', 30000)).toBe('1/2');
    expect(suggestRate('uchiiwai', 50000)).toBe('1/3');
    expect(suggestRate('kaiki', 10000)).toBe('1/3');
  });
});

describe('時期', () => {
  it('日付の計算（うるう年・月末）', () => {
    expect(addDays('2026-12-01', 48)).toBe('2027-01-18');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15');
    expect(addDays('2026-13-01', 1)).toBe('');
    expect(jpDate('2026-12-01')).toBe('2026年12月1日（火）');
  });
  it('香典返し（仏式）: 四十九日は命日の 48 日後、三十五日は 34 日後', () => {
    const t = okaeshiTiming('koudengaeshi', '2026-12-01', 'bukkyou');
    expect(t[0].label).toContain('四十九日');
    expect(t[0].from).toBe('2027-01-18');
    expect(t[0].to).toBe('2027-02-18');
    expect(t[1].from).toBe('2027-01-04');
  });
  it('神式は五十日祭、キリスト教は 1 か月後', () => {
    expect(okaeshiTiming('koudengaeshi', '2026-12-01', 'shintou')[0].from).toBe('2027-01-19');
    expect(okaeshiTiming('koudengaeshi', '2026-12-01', 'catholic')[0].from).toBe('2027-01-01');
  });
  it('内祝い・快気祝い', () => {
    expect(okaeshiTiming('uchiiwai', '2026-12-01')[0]).toMatchObject({ from: '2026-12-01', to: '2027-01-01' });
    expect(okaeshiTiming('kaiki', '2026-12-01')[0]).toMatchObject({ from: '2026-12-11', to: '2027-01-01' });
    expect(okaeshiTiming('kaiki', '')).toEqual([]);
  });
});

const rows: OkaeshiRow[] = [
  { id: 'a', type: 'koudengaeshi', name: '山田 太郎', relation: '叔父', amount: 10000, rate: '1/2', item: 'タオル', done: true },
  { id: 'b', type: 'koudengaeshi', name: '佐藤, 花子', relation: '友人', amount: 30000, rate: '1/3', item: '"お茶"', done: false },
  { id: 'c', type: 'koudengaeshi', name: '=SUM(A1)', relation: '', amount: 5000, rate: '1/2', item: '', done: false },
];

describe('一覧の合計と CSV', () => {
  it('合計', () => {
    expect(totals(rows)).toEqual({ received: 45000, returned: 5000 + 10000 + 2500, done: 1, count: 3 });
    expect(totals([])).toEqual({ received: 0, returned: 0, done: 0, count: 0 });
  });
  it('CSV: BOM・CRLF・引用符・式の無害化・合計行', () => {
    const csv = okaeshiCsv(rows);
    expect(csv.startsWith('﻿種類,名前,関係,いただいた金額,割合,お返しの目安,品物・メモ,済み\r\n')).toBe(true);
    expect(csv).toContain('"佐藤, 花子"');
    expect(csv).toContain('"""お茶"""');
    expect(csv).toContain("'=SUM(A1)");
    expect(csv.trimEnd().split('\r\n').at(-1)).toBe('合計,,,45000,,17500,,1/3');
    expect(csvCell('a\nb')).toBe('"a\nb"');
    expect(csvCell(-5)).toBe('-5');
    expect(toCsv([['x']])).toBe('﻿x\r\n');
  });
});

describe('記録帳', () => {
  const list: KirokuEntry[] = [
    { id: '1', date: '2026-05-01', dir: 'got', person: '田中 一郎', scene: 'shussan', amount: 10000, memo: 'ベビー服も', at: 1 },
    { id: '2', date: '2026-11-03', dir: 'gave', person: 'タナカ花子', scene: 'goshugi', amount: 30000, memo: '', at: 2 },
    { id: '3', date: '2026-08-10', dir: 'gave', person: '鈴木', scene: 'kouden', amount: 5000, memo: '会社関係', at: 3 },
  ];
  it('検索はひらがな・カタカナ・全角を区別しない、場面名でも探せる、新しい順', () => {
    expect(filterKiroku(list, '', 'all').map((e) => e.id)).toEqual(['2', '3', '1']);
    expect(filterKiroku(list, 'たなか', 'all').map((e) => e.id)).toEqual(['2']);
    expect(filterKiroku(list, '田中', 'all').map((e) => e.id)).toEqual(['1']);
    expect(filterKiroku(list, '香典', 'all').map((e) => e.id)).toEqual(['3']);
    expect(filterKiroku(list, 'ご祝儀 30000', 'gave').map((e) => e.id)).toEqual(['2']);
    expect(filterKiroku(list, '', 'got').map((e) => e.id)).toEqual(['1']);
    expect(filterKiroku(list, 'ないもの', 'all')).toEqual([]);
    expect(norm('ＡＢＣ　カナ')).toBe('abcかな');
  });
  it('合計と CSV', () => {
    expect(kirokuTotals(list)).toEqual({ got: 10000, gave: 35000 });
    const csv = kirokuCsv(list);
    expect(csv).toContain('日付,向き,相手,場面,金額,品物・メモ');
    expect(csv).toContain('2026-05-01,いただいた,田中 一郎,出産祝い,10000,ベビー服も');
  });
});
