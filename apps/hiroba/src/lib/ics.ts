/**
 * カレンダー（iCalendar / .ics）。時刻つきは日本時間（UTC+9、夏時間なし）を UTC に直して書く。
 * RFC 5545: 改行は CRLF、1 行 75 オクテットで折り返し、テキストはエスケープ。
 */
import { addDays } from './date.ts';
import type { Candidate } from './types.ts';

export function escapeText(s: string): string {
  return s.replace(/\\/g, '\\\\').replace(/;/g, '\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
}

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

/** 日本時間の日付と時刻 → UTC の "YYYYMMDDTHHMMSSZ" */
export function jstToUtc(date: string, time: string): string {
  const [y, m, d] = date.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d, hh - 9, mm));
  return t.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
}

export type IcsInput = { uid: string; title: string; candidate: Candidate; place?: string; description?: string; url?: string };

export function buildIcs(e: IcsInput, now = new Date()): string {
  const stamp = now.toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  const c = e.candidate;
  const lines = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Hiroba//JA', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'BEGIN:VEVENT', `UID:${e.uid}@hiroba`, `DTSTAMP:${stamp}`];
  if (c.start) {
    lines.push(`DTSTART:${jstToUtc(c.date, c.start)}`);
    let end = c.end;
    let endDate = c.date;
    if (!end) {
      // 終了時刻が無ければ 2 時間
      const [h, m] = c.start.split(':').map(Number);
      const total = h * 60 + m + 120;
      endDate = total >= 1440 ? addDays(c.date, 1) : c.date;
      end = `${String(Math.floor(total / 60) % 24).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
    } else if (end <= c.start) endDate = addDays(c.date, 1);
    lines.push(`DTEND:${jstToUtc(endDate, end)}`);
  } else {
    lines.push(`DTSTART;VALUE=DATE:${c.date.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${addDays(c.date, 1).replace(/-/g, '')}`);
  }
  lines.push(`SUMMARY:${escapeText(e.title)}`);
  if (e.place) lines.push(`LOCATION:${escapeText(e.place)}`);
  if (e.description) lines.push(`DESCRIPTION:${escapeText(e.description)}`);
  if (e.url) lines.push(`URL:${e.url}`);
  lines.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${escapeText(e.title)}`, 'TRIGGER:-P1D', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR');
  return lines.map(foldLine).join('\r\n') + '\r\n';
}

/**
 * 保存するファイル名。ブラウザによっては日本語のファイル名が「download」になるため、英数字だけにする。
 * 例: hiroba_20261219.ics / hiroba_Abc12345.csv
 */
export function fileName(key: string, ext: string, suffix = ''): string {
  const k = key.replace(/[^A-Za-z0-9-]/g, '').slice(0, 40) || 'event';
  return `hiroba_${k}${suffix}.${ext}`;
}
