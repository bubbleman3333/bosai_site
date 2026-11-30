import { categoryById } from './categories';
import { toDayNumber } from './expiry';
import { itemAmount } from './recommend';
import type { Item } from './types';

export interface IcsOptions {
  /** 期限の何日前に通知するか（0 以下なら通知なし） */
  alarmDaysBefore: number;
  /** DTSTAMP に使う時刻（テスト用に固定できる） */
  now?: Date;
}

/** RFC 5545 の TEXT 値のエスケープ */
export function escapeText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

const encoder = new TextEncoder();

/**
 * 1行を 75 オクテット以内に折り返す（RFC 5545 3.1）。
 * UTF-8 の多バイト文字の途中では切らない。継続行は先頭に空白1つ。
 */
export function foldLine(line: string): string {
  const parts: string[] = [];
  let current = '';
  let bytes = 0;
  let limit = 75;
  for (const ch of line) {
    const b = encoder.encode(ch).length;
    if (bytes + b > limit) {
      parts.push(current);
      current = '';
      bytes = 0;
      limit = 74; // 継続行は先頭の空白1オクテットぶん短く
    }
    current += ch;
    bytes += b;
  }
  parts.push(current);
  return parts.join('\r\n ');
}

const pad = (n: number) => String(n).padStart(2, '0');

function dayNumberToBasic(day: number): string {
  const d = new Date(day * 86_400_000);
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}`;
}

function utcStamp(d: Date): string {
  return `${d.getUTCFullYear()}${pad(d.getUTCMonth() + 1)}${pad(d.getUTCDate())}T${pad(d.getUTCHours())}${pad(
    d.getUTCMinutes(),
  )}${pad(d.getUTCSeconds())}Z`;
}

const fmtNum = (n: number) => String(Math.round(n * 100) / 100);

/** 期限のある品目を終日予定にした .ics（iCalendar）文字列を返す。改行は CRLF。 */
export function buildIcs(items: Item[], opts: IcsOptions): string {
  const stamp = utcStamp(opts.now ?? new Date());
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//sonaecho//bichiku//JA',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'X-WR-CALNAME:防災備蓄の期限',
  ];
  const dated = items.filter((i) => i.expiry).sort((a, b) => (a.expiry! < b.expiry! ? -1 : 1));
  for (const item of dated) {
    const c = categoryById(item.category);
    const start = toDayNumber(item.expiry!);
    const summary = `【備蓄期限】${item.name}（${fmtNum(item.count)}${c.countWord}）`;
    const desc = [
      `分類: ${c.label}`,
      `数量: ${fmtNum(item.count)}${c.countWord}（${fmtNum(itemAmount(item))}${c.unit}）`,
      item.note ? `メモ: ${item.note}` : '',
      '期限が来る前に普段の食事で消費し、同じ量を買い足しましょう（ローリングストック）。',
    ]
      .filter(Boolean)
      .join('\n');
    lines.push(
      'BEGIN:VEVENT',
      `UID:${item.id}@bichiku.sonaecho`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${dayNumberToBasic(start)}`,
      `DTEND;VALUE=DATE:${dayNumberToBasic(start + 1)}`,
      `SUMMARY:${escapeText(summary)}`,
      `DESCRIPTION:${escapeText(desc)}`,
      'TRANSP:TRANSPARENT',
    );
    if (opts.alarmDaysBefore > 0) {
      lines.push(
        'BEGIN:VALARM',
        'ACTION:DISPLAY',
        `TRIGGER:-P${Math.floor(opts.alarmDaysBefore)}D`,
        `DESCRIPTION:${escapeText(`${item.name}の期限まで${Math.floor(opts.alarmDaysBefore)}日`)}`,
        'END:VALARM',
      );
    }
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}
