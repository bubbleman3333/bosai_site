import { describe, expect, it } from 'vitest';
import { csvToFills, fillsToCsv, normDate, parseCsv } from '../src/core/csv.ts';
import { analyze, byPeriod, quickNenpi, summarize, type Fill } from '../src/core/fuel.ts';
import { addMonths, daysBetween, reminders } from '../src/core/remind.ts';
import { backupJson, emptyCar, fixData, restoreJson } from '../src/core/store.ts';

let seq = 0;
const F = (date: string, odo: number, liters: number, amount: number, full = true, extra: Partial<Fill> = {}): Fill => ({ id: `f${++seq}`, date, odo, liters, amount, full, ...extra });

describe('満タン法の燃費', () => {
  it('満タン → 満タン: 区間の距離 ÷ 量', () => {
    const { intervals } = analyze([F('2026-01-05', 10000, 30, 4950), F('2026-01-20', 10450, 30, 4950)]);
    expect(intervals).toHaveLength(1);
    expect(intervals[0].dist).toBe(450);
    expect(intervals[0].nenpi).toBe(15);
  });
  it('途中の継ぎ足し給油は次の満タンの区間の量に足す', () => {
    const { intervals, rows } = analyze([F('2026-01-05', 10000, 30, 4950), F('2026-01-12', 10200, 10, 1650, false), F('2026-01-20', 10600, 20, 3300)]);
    expect(intervals).toHaveLength(1);
    expect(intervals[0].used).toBe(30);
    expect(intervals[0].dist).toBe(600);
    expect(intervals[0].nenpi).toBe(20);
    expect(intervals[0].partials).toBe(1);
    // 継ぎ足しの行には燃費を出さない
    expect(rows[1].nenpi).toBeNull();
    expect(rows[1].delta).toBe(200);
  });
  it('最初の満タンより前の給油は使わない', () => {
    const { intervals } = analyze([F('2026-01-01', 9800, 10, 1650, false), F('2026-01-05', 10000, 30, 4950), F('2026-01-20', 10500, 25, 4000)]);
    expect(intervals).toHaveLength(1);
    expect(intervals[0].nenpi).toBe(20);
  });
  it('記録漏れの印があると、そこで区間を切る', () => {
    const { intervals } = analyze([F('2026-01-05', 10000, 30, 4950), F('2026-02-05', 11000, 30, 4950, true, { missed: true }), F('2026-02-20', 11450, 30, 4950)]);
    expect(intervals).toHaveLength(1);
    expect(intervals[0].dist).toBe(450);
  });
  it('走行距離が前以下の記録は外して注意を出す・並びは走行距離順', () => {
    const { intervals, rows } = analyze([F('2026-01-20', 10450, 30, 4950), F('2026-01-05', 10000, 30, 4950), F('2026-01-21', 10450, 5, 800)]);
    expect(intervals).toHaveLength(1);
    expect(rows.map((r) => r.fill.odo)).toEqual([10000, 10450, 10450]);
    expect(rows[2].warn).toContain('走行距離');
  });
  it('まとめ: 平均は距離の合計 ÷ 量の合計（区間の平均の平均ではない）', () => {
    const list = [F('2026-01-05', 10000, 30, 4950), F('2026-01-20', 10450, 30, 4950), F('2026-02-10', 11050, 30, 5100)];
    const s = summarize(list);
    // 450/30 = 15, 600/30 = 20 → 1050/60 = 17.5
    expect(s.avg).toBe(17.5);
    expect(s.best).toBe(20);
    expect(s.worst).toBe(15);
    expect(s.latest).toBe(20);
    expect(s.distance).toBe(1050);
    expect(s.amount).toBe(15000);
    // 最初の給油を除いた金額 10,050 ÷ 1,050km = 9.57… → 9.6
    expect(s.perKm).toBe(9.6);
    expect(s.lastOdo).toBe(11050);
  });
  it('月別・年別の集計（新しい順）', () => {
    const list = [F('2025-12-28', 9500, 30, 4800), F('2026-01-05', 10000, 30, 4950), F('2026-01-20', 10450, 30, 4950), F('2026-02-10', 11050, 30, 5100)];
    const m = byPeriod(list, 'month');
    // 1 月に閉じた区間: 500km/30L と 450km/30L → 950/60 = 15.83
    expect(m.map((p) => p.key)).toEqual(['2026-02', '2026-01', '2025-12']);
    expect(m[1]).toMatchObject({ count: 2, amount: 9900, liters: 60, distance: 950, nenpi: 15.83 });
    const y = byPeriod(list, 'year');
    expect(y.map((p) => p.key)).toEqual(['2026', '2025']);
    expect(y[0].amount).toBe(15000);
  });
  it('その場で燃費', () => {
    expect(quickNenpi(450, 30)).toBe(15);
    expect(quickNenpi(0, 30)).toBeNull();
  });
});

describe('CSV 入出力', () => {
  const list = [F('2026-01-05', 10000, 30.5, 5033), F('2026-01-12', 10200, 10, 1650, false, { memo: '継ぎ足し, 高速"SA"' }), F('2026-01-20', 10600, 20, 3300, true, { missed: true, memo: '=SUM(A1)' })];
  it('書き出し: BOM・見出し・エスケープ・数式の無効化', () => {
    const csv = fillsToCsv(list);
    expect(csv.startsWith('﻿日付,走行距離(km),給油量,金額(円),単価(円),満タン,記録漏れ,メモ\r\n')).toBe(true);
    expect(csv).toContain('"継ぎ足し, 高速""SA"""');
    expect(csv).toContain("'=SUM(A1)");
    expect(csv).toContain('2026-01-05,10000,30.5,5033,165,○,,');
  });
  it('書き出したものを読み込むと元に戻る', () => {
    const back = csvToFills(fillsToCsv(list));
    expect(back.errors).toEqual([]);
    expect(back.fills).toEqual(list.map(({ id: _id, ...f }) => ({ ...f, missed: !!f.missed, memo: f.memo ?? '' }))); // '=SUM(A1) の先頭の ' は読み込み時に外す
  });
  it('並びが違う・日付が / 区切り・単価だけ・読めない行はエラー', () => {
    const text = 'メモ,日付,給油量,単価(円),走行距離(km),満タン\nふつう,2026/1/5,30,165,"10,000",○\n,2026/2/30,30,165,10500,○\n継ぎ足し,2026/1/9,10,170,10100,\n';
    const r = csvToFills(text);
    expect(r.fills).toHaveLength(2);
    expect(r.fills[0]).toMatchObject({ date: '2026-01-05', odo: 10000, liters: 30, amount: 4950, full: true, memo: 'ふつう' });
    expect(r.fills[1]).toMatchObject({ date: '2026-01-09', full: false, amount: 1700 });
    expect(r.errors).toEqual(['3 行目: 日付・走行距離・給油量を読めませんでした']);
  });
  it('見出しのない CSV は既定の並び', () => {
    const r = csvToFills('2026-01-05,10000,30,4950,165,○\n');
    expect(r.fills[0]).toMatchObject({ odo: 10000, liters: 30, amount: 4950, full: true });
  });
  it('セルの改行・CRLF', () => {
    expect(parseCsv('a,"b\nc"\r\nd,e')).toEqual([['a', 'b\nc'], ['d', 'e']]);
    expect(normDate('2026年1月5日')).toBe('2026-01-05');
    expect(normDate('2026-13-01')).toBeNull();
  });
});

describe('保存と復元・リマインド', () => {
  it('壊れた値でも落ちない・バックアップから戻せる', () => {
    expect(fixData(null).cars).toHaveLength(1);
    const d = fixData({ cars: [{ id: 'a', name: 'ノート', fills: [{ id: 'x', date: '2026-01-05', odo: 1000, liters: 30, amount: 4950 }, { date: 'bad', liters: 3 }, { id: 'x', date: '2026-01-06', odo: 1100, liters: 3, amount: 500 }] }], carId: 'zzz', theme: 'dark' });
    expect(d.cars[0].fills).toHaveLength(2);
    expect(d.cars[0].fills[0].id).not.toBe(d.cars[0].fills[1].id);
    expect(d.carId).toBe('a');
    expect(d.theme).toBe('dark');
    const back = restoreJson(backupJson(d))!;
    expect(back).toEqual(d);
    expect(restoreJson('{"x":1}')).toBeNull();
    expect(restoreJson('not json')).toBeNull();
  });
  it('日付の計算', () => {
    expect(daysBetween('2026-12-01', '2026-12-31')).toBe(30);
    expect(addMonths('2026-08-31', 6)).toBe('2027-02-28');
  });
  it('期限切れ・近い・まだ先の順。オイルは日付と距離の早いほう', () => {
    const car = emptyCar({ maint: { shaken: '2027-01-10', tenken: '2026-11-20', hoken: '2027-06-01', tire: '', oilDate: '2026-09-01', oilOdo: 20000, oilKm: 5000, oilMonths: 6 } });
    const r = reminders(car, '2026-12-01', 24800);
    expect(r.map((x) => [x.id, x.status])).toEqual([
      ['tenken', 'over'],
      ['shaken', 'soon'],
      ['oil', 'soon'],
      ['hoken', 'ok'],
    ]);
    expect(r.find((x) => x.id === 'oil')!.text).toContain('あと 200 km');
    // 5 月は税の納期
    expect(reminders(emptyCar(), '2027-05-10', null).map((x) => x.id)).toEqual(['tax']);
  });
});
