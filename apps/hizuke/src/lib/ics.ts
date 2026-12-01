/**
 * カレンダー（iCalendar / .ics）の生成。終日の予定と、任意の数日前の通知。
 * RFC 5545: 改行は CRLF、1 行 75 オクテットで折り返し、テキストはエスケープ。
 */
import { toISO } from './date.ts';

export type IcsEvent = { title: string; serial: number; description?: string; url?: string; alarmDaysBefore?: number | null; uid?: string };

export function escapeText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

/** 75 オクテットごとに折り返す（UTF-8 の文字の途中では切らない） */
export function foldLine(line: string): string {
  const enc = new TextEncoder();
  const out: string[] = [];
  let cur = '';
  let bytes = 0;
  for (const ch of line) {
    const b = enc.encode(ch).length;
    const limit = out.length === 0 ? 75 : 74;
    if (bytes + b > limit) {
      out.push(cur);
      cur = '';
      bytes = 0;
    }
    cur += ch;
    bytes += b;
  }
  out.push(cur);
  return out.join('\r\n ');
}

const ymd = (s: number) => toISO(s).replace(/-/g, '');

export function buildIcs(events: IcsEvent[], now: Date = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hizuke//JA', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'];
  for (const [i, e] of events.entries()) {
    lines.push(
      'BEGIN:VEVENT',
      `UID:${e.uid ?? `${ymd(e.serial)}-${i}-${hash(e.title)}@hizuke`}`,
      `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${ymd(e.serial)}`,
      `DTEND;VALUE=DATE:${ymd(e.serial + 1)}`,
      `SUMMARY:${escapeText(e.title)}`,
      'TRANSP:TRANSPARENT',
    );
    if (e.description) lines.push(`DESCRIPTION:${escapeText(e.description)}`);
    if (e.url) lines.push(`URL:${e.url}`);
    if (e.alarmDaysBefore != null && e.alarmDaysBefore >= 0) {
      // 終日の予定の開始（0 時）から見て、n 日前の 9 時に通知
      const n = e.alarmDaysBefore;
      const trigger = n === 0 ? 'PT9H' : `-P${n - 1 > 0 ? `${n - 1}D` : ''}T15H`;
      lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(e.title)}`, `TRIGGER:${trigger}`, 'END:VALARM');
    }
    lines.push('END:VEVENT');
  }
  lines.push('END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

function hash(s: string): string {
  let h = 5381;
  for (const c of s) h = ((h * 33) ^ c.codePointAt(0)!) >>> 0;
  return h.toString(36);
}

/** ファイル名（OS で使えない文字を除く） */
export function icsFileName(title: string, serial: number): string {
  const base = title.replace(/[\\/:*?"<>|\u0000-\u001f]/g, '').trim().slice(0, 40) || 'event';
  return `${base}_${ymd(serial)}.ics`;
}
