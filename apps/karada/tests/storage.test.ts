import { describe, expect, it } from 'vitest';
import { entryOnOrBefore, fromCsv, movingAvg, normalizeLog, toCsv, upsert, type Entry } from '../src/lib/storage.ts';

describe('記録', () => {
  it('不正な行を捨て、同じ日付は後の方、日付順にそろえる', () => {
    const l = normalizeLog([
      { date: '2026-12-02', weight: 60 },
      { date: '2026-12-01', weight: 61, fat: 25, memo: '  朝  ' },
      { date: '2026-12-02', weight: 59.8 },
      { date: '2026-13-01', weight: 60 },
      { date: '2026-12-03', weight: -1 },
      { date: '2026-12-04', weight: 'x' },
      null,
    ]);
    expect(l).toEqual([
      { date: '2026-12-01', weight: 61, fat: 25, memo: '朝' },
      { date: '2026-12-02', weight: 59.8 },
    ]);
    expect(normalizeLog('壊れた')).toEqual([]);
    expect(upsert(l, { date: '2026-12-01', weight: 60.5 })[0].weight).toBe(60.5);
  });

  it('CSV の書き出しと読み込み（往復で同じ、メモのカンマ・引用符、/ 区切りの日付）', () => {
    const log: Entry[] = [
      { date: '2026-11-30', weight: 62.4, fat: 28.1, waist: 80, memo: '夕食, 多め "外食"' },
      { date: '2026-12-01', weight: 62 },
    ];
    const csv = toCsv(log);
    expect(csv.split('\r\n')[0]).toBe('日付,体重(kg),体脂肪率(%),腹囲(cm),メモ');
    expect(fromCsv(csv)).toEqual({ entries: log, skipped: 0 });
    expect(fromCsv('﻿2026/1/5,55.5\n不正な行\n2026/1/6,abc\n').entries).toEqual([{ date: '2026-01-05', weight: 55.5 }]);
    expect(fromCsv('2026/1/5,55.5\n不正な行\n2026/1/6,abc\n').skipped).toBe(2);
  });

  it('移動平均と、ある日以前の最新の記録', () => {
    const log: Entry[] = [60, 61, 62, 63].map((w, i) => ({ date: `2026-12-0${i + 1}`, weight: w }));
    expect(movingAvg(log, 7)).toEqual([null, null, 61, 61.5]);
    expect(movingAvg(log, 2)).toEqual([null, 60.5, 61.5, 62.5]);
    expect(entryOnOrBefore(log, '2026-12-02')!.weight).toBe(61);
    expect(entryOnOrBefore(log, '2026-11-01')).toBeNull();
  });
});
