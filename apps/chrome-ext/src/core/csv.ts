import type { HistoryEntry, PlatformConfig } from './types';
import { formatPermille } from './calc';

export const CSV_HEADER = [
  '保存日時',
  '出品先',
  'メモ',
  '販売価格',
  '販売手数料',
  '送料',
  '手取り',
  '仕入れ値',
  'その他経費',
  '利益',
  '利益率',
];

/** 数式インジェクション対策と CSV エスケープ */
export function escapeCsvCell(value: string): string {
  let v = value;
  if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`;
  if (/[",\r\n]/.test(v)) v = `"${v.replace(/"/g, '""')}"`;
  return v;
}

/** 履歴 → CSV（UTF-8 BOM 付き、CRLF 区切り。Excel でそのまま開ける） */
export function historyToCsv(entries: HistoryEntry[], platforms: PlatformConfig[]): string {
  const nameOf = (id: string) => platforms.find((p) => p.id === id)?.name ?? id;
  const lines = [CSV_HEADER.join(',')];
  for (const e of entries) {
    lines.push(
      [
        e.savedAt,
        nameOf(e.platform),
        e.memo,
        String(e.price),
        String(e.fee),
        String(e.shipping),
        String(e.payout),
        String(e.cost),
        String(e.otherCost),
        String(e.profit),
        formatPermille(e.marginPermille),
      ]
        .map((c, i) => (i <= 2 ? escapeCsvCell(c) : c))
        .join(','),
    );
  }
  return `﻿${lines.join('\r\n')}\r\n`;
}

/** tedori-history-YYYYMMDD.csv（ローカル日付） */
export function csvFileName(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `tedori-history-${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}.csv`;
}
