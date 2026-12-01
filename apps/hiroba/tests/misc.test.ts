import { describe, expect, it } from 'vitest';
import { buildIcs, foldLine, jstToUtc, fileName } from '../src/lib/ics.ts';
import { recordCsv, cell } from '../src/lib/csv.ts';
import { announceText, answerReplyText, inviteText, lineShareUrl, reminderText, summaryText } from '../src/lib/text.ts';
import { dateRange, daysUntil, monthGrid, shortJa, todayJst, weekdayOf } from '../src/lib/date.ts';
import { attendanceFromDecided, duplicateRecord, newRecord, sortCandidates } from '../src/lib/event.ts';
import { loadEvents, saveEvents } from '../src/lib/storage.ts';
import { makeQr, qrPath } from '../src/lib/qr.ts';
import { TEMPLATES } from '../src/lib/templates.ts';
import { DEF, ans } from './fixtures.ts';
import type { EventRecord } from '../src/lib/types.ts';

const rec = (over: Partial<EventRecord> = {}): EventRecord => ({
  ...newRecord(DEF, 0),
  answers: [ans({ rid: 'aaaaaa', name: '佐藤', marks: [2, 2, 0, 1], plus: 0 }), ans({ rid: 'bbbbbb', name: '=鈴木', marks: [2, 1, 2, 1], plus: 1, comment: 'a,"b"' })],
  ...over,
});

describe('日付', () => {
  it('曜日・範囲・カレンダー', () => {
    expect(weekdayOf('2026-12-01')).toBe(2);
    expect(shortJa('2026-12-05')).toBe('12/5（土）');
    expect(dateRange('2026-12-01', '2026-12-07')).toHaveLength(7);
    expect(dateRange('2026-12-07', '2026-12-01', [0, 6])).toEqual(['2026-12-05', '2026-12-06']);
    const g = monthGrid(2026, 12);
    expect(g.length % 7).toBe(0);
    expect(g[2]).toBe('2026-12-01');
    expect(todayJst(Date.parse('2026-11-30T15:30:00Z'))).toBe('2026-12-01');
    expect(daysUntil('2026-12-10', Date.parse('2026-12-01T01:00:00Z'))).toBe(9);
  });

  it('候補の並べ替えと重複除去', () => {
    expect(sortCandidates([{ date: '2026-12-05', start: '19:00' }, { date: '2026-12-05' }, { date: '2026-12-01' }, { date: '2026-12-05', start: '19:00' }])).toEqual([
      { date: '2026-12-01' },
      { date: '2026-12-05' },
      { date: '2026-12-05', start: '19:00' },
    ]);
  });
});

describe('.ics', () => {
  it('時刻つきは日本時間を UTC に直す', () => {
    expect(jstToUtc('2026-12-18', '19:00')).toBe('20261218T100000Z');
    expect(jstToUtc('2026-12-18', '08:00')).toBe('20261217T230000Z');
    const ics = buildIcs({ uid: 'x', title: '忘年会, 2026', candidate: DEF.candidates[0], place: '新宿' }, new Date('2026-12-01T00:00:00Z'));
    expect(ics).toContain('DTSTART:20261218T100000Z\r\n');
    expect(ics).toContain('DTEND:20261218T120000Z\r\n');
    expect(ics).toContain('SUMMARY:忘年会\\, 2026');
    expect(ics).toContain('LOCATION:新宿');
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });

  it('終了なしは 2 時間、終日は日付だけ、日付をまたぐ終了', () => {
    expect(buildIcs({ uid: 'x', title: 't', candidate: { date: '2026-12-19', start: '23:00' } })).toContain('DTEND:20261219T160000Z');
    const allDay = buildIcs({ uid: 'x', title: 't', candidate: { date: '2026-12-31' } });
    expect(allDay).toContain('DTSTART;VALUE=DATE:20261231');
    expect(allDay).toContain('DTEND;VALUE=DATE:20270101');
    expect(buildIcs({ uid: 'x', title: 't', candidate: { date: '2026-12-19', start: '22:00', end: '01:00' } })).toContain('DTEND:20261219T160000Z');
  });

  it('長い行は 75 バイトで折り返す', () => {
    const f = foldLine('DESCRIPTION:' + 'あ'.repeat(60));
    for (const l of f.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
    expect(fileName('2026-12-19', 'ics')).toBe('hiroba_2026-12-19.ics');
    expect(fileName('忘年会', 'csv')).toBe('hiroba_event.csv');
  });
});

describe('CSV', () => {
  it('参加者 × 候補の表・集計行・無害化', () => {
    const csv = recordCsv(rec({ decided: 1, paid: { aaaaaa: true } }));
    expect(csv.startsWith('﻿')).toBe(true);
    const lines = csv.slice(1).trim().split('\r\n');
    expect(lines[0]).toBe('名前,12/18（金） 19:00〜21:00,12/19（土） 18:30〜,12/25（金）,1/8（金） 19:00〜21:30,出欠,同伴,食事の希望・アレルギー,コメント,会費,回答日時');
    expect(lines[1].startsWith('佐藤,○,○,×,△,参加,0,えびアレルギー,遅れるかも,済,')).toBe(true);
    expect(lines[2].startsWith(`'=鈴木,○,△,○,△,未定,1,えびアレルギー,"a,""b""",未,`)).toBe(true);
    expect(lines[3]).toBe('○の数,2,1,1,0');
    expect(cell('-1')).toBe('-1');
    expect(cell('@x')).toBe("'@x");
  });
});

describe('文面', () => {
  it('案内・回答・リマインド・決定・集計', () => {
    const url = 'https://x.test/hiroba/#e=HB1.rA';
    const inv = inviteText(DEF, url);
    expect(inv).toContain('【日程調整】忘年会の日程調整');
    expect(inv).toContain('候補日（4 件）に ○△× で回答');
    expect(inv).toContain('回答の締め切り: 12/10（木）');
    expect(inv).toContain(url);
    const reply = answerReplyText(DEF, ans(), 'HB1.rXYZ', 'https://x.test/hiroba/#a=HB1.rXYZ');
    expect(reply).toContain('○ 12/18（金） 19:00〜21:00');
    expect(reply).toContain('－ 1/8（金）');
    expect(reply).toContain('HB1.rXYZ');
    const now = Date.parse('2026-12-08T01:00:00Z');
    expect(reminderText(rec(), url, ['田中', '伊藤'], now)).toContain('締め切りは 12/10（木）（あと 2 日）です。');
    expect(reminderText(rec(), url, ['田中', '伊藤'], now)).toContain('まだの方: 田中さん、伊藤さん');
    expect(reminderText(rec(), url, [], Date.parse('2026-12-10T01:00:00Z'))).toContain('締め切りは今日です');
    const ann = announceText(rec(), 0);
    expect(ann).toContain('日時: 2026年12月18日（金） 19:00〜21:00');
    expect(ann).toContain('参加予定: 3 名（佐藤、=鈴木）');
    expect(summaryText(rec())).toContain('1. 12/18（金） 19:00〜21:00 ○2 △0 ×0');
    expect(lineShareUrl('a b')).toBe('https://line.me/R/share?text=a%20b');
  });
});

describe('イベントの複製・出欠への引き継ぎ', () => {
  it('複製は新しい ID で回答は空', () => {
    const d = duplicateRecord(rec({ invitees: ['A'] }), 5);
    expect(d.def.id).not.toBe(DEF.id);
    expect(d.def.title).toBe('忘年会の日程調整（コピー）');
    expect(d.answers).toEqual([]);
    expect(d.invitees).toEqual(['A']);
  });
  it('決定した日で出欠確認を作る', () => {
    expect(attendanceFromDecided(rec())).toBeNull();
    const a = attendanceFromDecided(rec({ decided: 3 }))!;
    expect(a.def.kind).toBe('attendance');
    expect(a.def.title).toBe('忘年会');
    expect(a.def.candidates).toEqual([DEF.candidates[3]]);
  });
});

describe('保存・QR・テンプレート', () => {
  it('壊れたデータは空として読む', () => {
    const mem = new Map<string, string>();
    const s = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v), removeItem: (k: string) => void mem.delete(k) };
    expect(loadEvents(s)).toEqual([]);
    mem.set('hiroba:v1:events', '{broken');
    expect(loadEvents(s)).toEqual([]);
    expect(saveEvents([rec()], s)).toBe(true);
    expect(loadEvents(s)[0].answers).toHaveLength(2);
  });
  it('QR コードを作れる（長い URL も）', () => {
    const m = makeQr('https://bubbleman3333.github.io/bosai_site/hiroba/#e=HB1.z' + 'A'.repeat(600))!;
    expect(m.size).toBeGreaterThan(21);
    expect(qrPath(m).d).toMatch(/^M\d/);
  });
  it('テンプレートは 6 種で ID が重ならない', () => {
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
    expect(TEMPLATES.map((t) => t.id)).toEqual(expect.arrayContaining(['nomikai', 'kaigi', 'offkai', 'pta']));
  });
});
