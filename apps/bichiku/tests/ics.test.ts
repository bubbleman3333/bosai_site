import { describe, expect, it } from 'vitest';
import { buildIcs, escapeText, foldLine } from '../src/lib/ics';
import type { Item } from '../src/lib/types';

const items: Item[] = [
  { id: 'w1', name: '保存水 2L', category: 'water', count: 6, perUnit: 2, expiry: '2027-03-15', note: '', updatedAt: '' },
  { id: 'r1', name: 'アルファ化米, 五目;ごはん', category: 'staple', count: 10, perUnit: 1, expiry: '2026-12-31', note: '台所\n下段', updatedAt: '' },
  { id: 'n1', name: '懐中電灯', category: 'other', count: 1, perUnit: 1, expiry: null, note: '', updatedAt: '' },
];
const now = new Date(Date.UTC(2026, 10, 30, 12, 0, 0));
const octets = (s: string) => new TextEncoder().encode(s).length;

describe('ics', () => {
  const ics = buildIcs(items, { alarmDaysBefore: 14, now });
  const unfolded = ics.replace(/\r\n /g, '');

  it('VCALENDAR の外形と CRLF 改行', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics.replace(/\r\n/g, '')).not.toMatch(/\n/);
  });

  it('期限のある品目だけを期限順の終日予定にする', () => {
    expect(unfolded.match(/BEGIN:VEVENT/g)).toHaveLength(2);
    expect(unfolded.indexOf('UID:r1@')).toBeLessThan(unfolded.indexOf('UID:w1@'));
    expect(unfolded).toContain('DTSTART;VALUE=DATE:20261231\r\nDTEND;VALUE=DATE:20270101');
    expect(unfolded).toContain('DTSTART;VALUE=DATE:20270315\r\nDTEND;VALUE=DATE:20270316');
    expect(unfolded).toContain('DTSTAMP:20261130T120000Z');
    expect(unfolded).not.toContain('懐中電灯');
  });

  it('通知（VALARM）を指定日数前に付ける', () => {
    expect(unfolded.match(/TRIGGER:-P14D/g)).toHaveLength(2);
    expect(buildIcs(items, { alarmDaysBefore: 0, now })).not.toContain('VALARM');
  });

  it('カンマ・セミコロン・改行をエスケープする', () => {
    expect(unfolded).toContain('SUMMARY:【備蓄期限】アルファ化米\\, 五目\\;ごはん（10個）');
    expect(unfolded).toContain('メモ: 台所\\n下段');
    expect(escapeText('a\\b')).toBe('a\\\\b');
  });

  it('全行が75オクテット以内で、多バイト文字を割らない', () => {
    for (const line of ics.split('\r\n')) expect(octets(line)).toBeLessThanOrEqual(75);
    const long = 'DESCRIPTION:' + 'あ'.repeat(100);
    const folded = foldLine(long);
    expect(folded.replace(/\r\n /g, '')).toBe(long);
    for (const line of folded.split('\r\n')) expect(octets(line)).toBeLessThanOrEqual(75);
  });

  it('品目がなくても有効なカレンダーを返す', () => {
    expect(buildIcs([], { alarmDaysBefore: 7, now })).toContain('BEGIN:VCALENDAR');
  });
});
