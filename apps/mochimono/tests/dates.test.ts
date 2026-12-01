import { describe, expect, it } from 'vitest';
import { addDays, buildIcs, diffDays, dueDate, dueState, dueText, icsCount, icsEscape, icsFold, mdw, parseYmd } from '../src/core/dates.ts';
import type { Item } from '../src/core/types.ts';

describe('日付の計算', () => {
  it('足し算・引き算（月・年・うるう年をまたぐ）', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(dueDate('2027-03-20', 30)).toBe('2027-02-18');
    expect(dueDate('2027-03-20', -14)).toBe('2027-04-03');
    expect(diffDays('2026-12-01', '2027-01-01')).toBe(31);
    expect(diffDays('2026-03-29', '2026-03-28')).toBe(-1);
    expect(parseYmd('2026-02-30')).toBeNull();
    expect(mdw('2026-12-24')).toBe('12/24（木）');
  });
  it('期限の言い方', () => {
    expect([0, 1, 7, 14, 21, 30, 60, -14].map(dueText)).toEqual(['当日', '1日前まで', '7日前まで', '2週間前まで', '3週間前まで', '1か月前まで', '2か月前まで', '14日後まで']);
  });
  it('期限の状態', () => {
    const base = '2026-12-20';
    expect(dueState({ due: 10, done: false }, base, '2026-12-11')).toEqual({ date: '2026-12-10', left: -1, state: 'over' });
    expect(dueState({ due: 9, done: false }, base, '2026-12-11')!.state).toBe('today');
    expect(dueState({ due: 3, done: false }, base, '2026-12-11')!.state).toBe('soon');
    expect(dueState({ due: 0, done: false }, '2027-01-30', '2026-12-11')!.state).toBe('later');
    expect(dueState({ due: 10, done: true }, base, '2026-12-11')!.state).toBe('done');
    expect(dueState({ done: false }, base, '2026-12-11')).toBeNull();
  });
});

describe('カレンダー（.ics）', () => {
  const items: Item[] = [
    { id: 'a', name: '転出届', cat: 'gov', qty: 1, unit: '', done: false, due: 7, note: '14 日前から' },
    { id: 'b', name: '転入届, 転居届; 住所', cat: 'gov', qty: 1, unit: '', done: false, due: -14 },
    { id: 'c', name: '済んだこと', cat: 'gov', qty: 1, unit: '', done: true, due: 3 },
    { id: 'd', name: '期限なし', cat: 'gov', qty: 1, unit: '', done: false },
  ];
  const ics = buildIcs({ id: 'L1', title: '引っ越し', items, date: '2027-03-20' }, new Date('2026-12-01T00:00:00Z'));
  it('終日の予定で、期限つき・未チェックのものだけ', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics.match(/BEGIN:VEVENT/g)!.length).toBe(2);
    expect(ics).toContain('DTSTART;VALUE=DATE:20270313\r\nDTEND;VALUE=DATE:20270314');
    expect(ics).toContain('DTSTART;VALUE=DATE:20270403');
    expect(ics).toContain('UID:L1-a@mochimono');
    expect(ics).toContain('DTSTAMP:20261201T000000Z');
    expect(ics).toContain('SUMMARY:転入届\\, 転居届\\; 住所（引っ越し）');
    expect(ics).toContain('DESCRIPTION:7日前まで\\n14 日前から');
    expect(ics).not.toContain('済んだこと');
    expect(icsCount({ items, date: '2027-03-20' })).toBe(2);
    expect(icsCount({ items })).toBe(0);
  });
  it('1 行は 75 バイト以内に折り返す（日本語の途中で切らない）', () => {
    for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    const long = 'SUMMARY:' + 'あ'.repeat(60);
    const folded = icsFold(long);
    expect(folded.replace(/\r\n /g, '')).toBe(long);
    expect(icsEscape('a\\b\nc')).toBe('a\\\\b\\nc');
  });
});
