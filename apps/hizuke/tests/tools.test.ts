import { describe, expect, it } from 'vitest';
import { buildIcs, escapeText, foldLine, icsFileName } from '../src/lib/ics.ts';
import { clockDiff, formatClock, formatDuration, formatHM, nightMinutes, parseClock, parseDuration, pay, sumDurations, sumWork, toDecimalHours } from '../src/lib/time.ts';
import { fromISO } from '../src/lib/date.ts';

describe('.ics', () => {
  const ics = buildIcs([{ title: '申請の締め切り; 書類, 提出', serial: fromISO('2026-12-15')!, description: '1行目\n2行目', url: 'https://example.com/?a=1', alarmDaysBefore: 1 }], new Date('2026-12-01T00:00:00Z'));
  it('終日の予定と通知', () => {
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
    expect(ics).toContain('DTSTART;VALUE=DATE:20261215\r\n');
    expect(ics).toContain('DTEND;VALUE=DATE:20261216\r\n');
    expect(ics).toContain('SUMMARY:申請の締め切り\\; 書類\\, 提出');
    expect(ics).toContain('DESCRIPTION:1行目\\n2行目');
    expect(ics).toContain('TRIGGER:-PT15H');
    expect(ics).toContain('DTSTAMP:20261201T000000Z');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics).not.toMatch(/[^\r]\n/);
  });
  it('通知: 当日 9 時・3 日前', () => {
    const a = buildIcs([{ title: 'x', serial: 0, alarmDaysBefore: 0 }]);
    expect(a).toContain('TRIGGER:PT9H');
    const b = buildIcs([{ title: 'x', serial: 0, alarmDaysBefore: 3 }]);
    expect(b).toContain('TRIGGER:-P2DT15H');
    const c = buildIcs([{ title: 'x', serial: 0 }]);
    expect(c).not.toContain('VALARM');
  });
  it('75 オクテットで折り返す（マルチバイト文字の途中で切らない）', () => {
    const line = 'SUMMARY:' + 'あ'.repeat(60);
    const folded = foldLine(line);
    const enc = new TextEncoder();
    for (const l of folded.split('\r\n')) expect(enc.encode(l).length).toBeLessThanOrEqual(75);
    expect(folded.replace(/\r\n /g, '')).toBe(line);
    expect(escapeText('a\\b')).toBe('a\\\\b');
  });
  it('ファイル名', () => {
    expect(icsFileName('締め切り: A/B', fromISO('2026-12-15')!)).toBe('締め切り AB_20261215.ics');
    expect(icsFileName('', 0)).toBe('event_19700101.ics');
  });
});

describe('時間の計算', () => {
  it('時刻の読み取り', () => {
    expect(parseClock('9:30')).toBe(570);
    expect(parseClock('０９：３０')).toBe(570);
    expect(parseClock('930')).toBe(570);
    expect(parseClock('2130')).toBe(1290);
    expect(parseClock('9時')).toBe(540);
    expect(parseClock('9時30分')).toBe(570);
    expect(parseClock('25:00')).toBe(1500);
    expect(parseClock('9:60')).toBeNull();
    expect(parseClock('abc')).toBeNull();
  });
  it('時間の長さの読み取り', () => {
    expect(parseDuration('7:30')).toBe(450);
    expect(parseDuration('7.5')).toBe(450);
    expect(parseDuration('7.5h')).toBe(450);
    expect(parseDuration('7時間30分')).toBe(450);
    expect(parseDuration('45分')).toBe(45);
    expect(parseDuration('90m')).toBe(90);
    expect(parseDuration('-1:15')).toBe(-75);
    expect(parseDuration('x')).toBeNull();
  });
  it('表示', () => {
    expect(formatDuration(450)).toBe('7時間30分');
    expect(formatDuration(480)).toBe('8時間');
    expect(formatDuration(45)).toBe('45分');
    expect(formatDuration(-75)).toBe('−1時間15分');
    expect(formatHM(450)).toBe('7:30');
    expect(formatHM(3000)).toBe('50:00');
    expect(formatClock(1500)).toBe('翌1:00');
    expect(toDecimalHours(450)).toBe(7.5);
    expect(toDecimalHours(20)).toBe(0.33);
  });
  it('時刻の差（日付をまたぐ）', () => {
    expect(clockDiff(540, 1080)).toEqual({ minutes: 540, overnight: false });
    expect(clockDiff(1320, 360)).toEqual({ minutes: 480, overnight: true });
  });
  it('深夜時間', () => {
    expect(nightMinutes(540, 1080)).toBe(0);
    expect(nightMinutes(1260, 1440 + 360)).toBe(420); // 21:00〜翌 6:00 → 22〜5 の 7 時間
    expect(nightMinutes(0, 360)).toBe(300);
  });
  it('勤務時間の合計と給与', () => {
    const w = sumWork([
      { start: '9:00', end: '18:00', breakMin: '60' },
      { start: '9:00', end: '20:00', breakMin: '1:00' },
      { start: '22:00', end: '6:00', breakMin: '' },
      { start: '', end: '', breakMin: '' },
      { start: '9:00', end: 'x', breakMin: '' },
    ]);
    expect(w.days).toBe(3);
    expect(w.total).toBe(480 + 600 + 480);
    expect(w.overtime).toBe(120);
    expect(w.night).toBe(420);
    expect(w.rows[2].overnight).toBe(true);
    expect(w.rows[4].error).toBeTruthy();
    expect(pay(450, 1200)).toEqual({ base: 9000, night: 0, overtime: 0, total: 9000 });
    expect(pay(600, 1100, { premium: true, overtimeMin: 120, nightMin: 60 })).toEqual({ base: 11000, night: 275, overtime: 550, total: 11825 });
  });
  it('時間の合計', () => {
    expect(sumDurations(['1:30', '45分', '', '2.25', 'x'])).toEqual({ total: 90 + 45 + 135, invalid: [4] });
  });
});
