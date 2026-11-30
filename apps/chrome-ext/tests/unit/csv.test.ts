import { describe, expect, it } from 'vitest';
import { csvFileName, escapeCsvCell, historyToCsv } from '../../src/core/csv';
import { DEFAULT_PLATFORMS } from '../../src/core/platforms';
import type { HistoryEntry } from '../../src/core/types';

const e: HistoryEntry = {
  id: 'a',
  savedAt: '2026-11-30T01:02:03.000Z',
  platform: 'yahoo',
  memo: 'ニット, "古着"\n2枚',
  price: 3000,
  cost: 1000,
  shipping: 210,
  otherCost: 0,
  fee: 150,
  payout: 2640,
  profit: 1640,
  marginPermille: 547,
};

describe('csv', () => {
  it('has BOM and Japanese header', () => {
    const csv = historyToCsv([e], DEFAULT_PLATFORMS);
    expect(csv.startsWith('﻿保存日時,出品先,メモ,販売価格')).toBe(true);
    expect(csv).toContain('Yahoo!フリマ');
    expect(csv).toContain('54.7%');
    expect(csv.endsWith('\r\n')).toBe(true);
  });
  it('escapes commas, quotes and newlines', () => {
    const csv = historyToCsv([e], DEFAULT_PLATFORMS);
    expect(csv).toContain('"ニット, ""古着""\n2枚"');
  });
  it('neutralizes formula-like cells', () => {
    expect(escapeCsvCell('=SUM(A1)')).toBe("'=SUM(A1)");
    expect(escapeCsvCell('+1')).toBe("'+1");
    expect(escapeCsvCell('-1')).toBe("'-1");
    expect(escapeCsvCell('@x')).toBe("'@x");
    expect(escapeCsvCell('=a,b')).toBe('"\'=a,b"');
    expect(escapeCsvCell('普通のメモ')).toBe('普通のメモ');
  });
  it('builds the file name', () => {
    expect(csvFileName(new Date(2026, 0, 5))).toBe('tedori-history-20260105.csv');
  });
});
