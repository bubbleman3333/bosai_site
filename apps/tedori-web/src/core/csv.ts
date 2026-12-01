/** CSV（UTF-8 BOM・CRLF。数式の無害化）。escapeCsvCell は Chrome 拡張から複製 */
export function escapeCsvCell(value: string): string {
  let v = value;
  if (/^[=+\-@\t\r]/.test(v)) v = `'${v}`;
  if (/[",\r\n]/.test(v)) v = `"${v.replace(/"/g, '""')}"`;
  return v;
}

/** 文字列の列は無害化、数値（と -20.0% のような数値だけの文字列）はそのまま */
export function toCsv(header: string[], rows: (string | number)[][]): string {
  const lines = [header.map(escapeCsvCell).join(',')];
  for (const r of rows) lines.push(r.map((c) => (typeof c === 'number' || /^-?\d+(\.\d+)?%?$/.test(c) ? String(c) : escapeCsvCell(c))).join(','));
  return `﻿${lines.join('\r\n')}\r\n`;
}

/** tedori-<kind>-YYYYMMDD.csv（ローカル日付） */
export function csvFileName(kind: string, date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `tedori-${kind}-${date.getFullYear()}${pad(date.getMonth() + 1)}${pad(date.getDate())}.csv`;
}
