import { describe, expect, it } from 'vitest';
import { lateNightHours, monthDays, spanMin, weeksOfMonth, workHours } from '../src/lib/calendar.ts';
import { assign, copyRect, parseTsv, pasteAt, toggleLock, toggleWishOff, toTsv, applySolved } from '../src/lib/edit.ts';
import { foldLine, patternsCsv, toCsv, toIcs } from '../src/lib/exporters.ts';
import { History } from '../src/lib/history.ts';
import { HOLIDAYS, holidayName } from '../src/lib/holidays.ts';
import { applyReplies, b64urlDecode, b64urlEncode, makeRequest, parseReplies, parseRequestHash, replyText, requestHash } from '../src/lib/kibou.ts';
import { PAPER_MM, PRINT_MARGIN_MM, pageCss, printLayout } from '../src/lib/print.ts';
import { createSheet, normalizeSheet, requiredFor } from '../src/lib/sheet.ts';
import { makeBackup, parseBackup } from '../src/lib/store.ts';
import { summarizeDays, summarizeMembers, totals } from '../src/lib/summary.ts';
import { TEMPLATES } from '../src/lib/templates.ts';
import type { Pattern, Sheet } from '../src/lib/types.ts';
import { describe as describeV, validate } from '../src/lib/validate.ts';

const sheet = (template = 'simple', y = 2027, m = 1): Sheet => createSheet({ year: y, month: m, template, id: 's1' });

describe('祝日（内閣府「国民の祝日」2026〜2027）', () => {
  it('2026 年は 18 日、2027 年は 17 日（振替休日を含む）', () => {
    expect(Object.keys(HOLIDAYS).filter((k) => k.startsWith('2026')).length).toBe(18);
    expect(Object.keys(HOLIDAYS).filter((k) => k.startsWith('2027')).length).toBe(17);
  });
  it('振替休日・国民の休日・移動する祝日', () => {
    expect(holidayName(2026, 5, 6)).toBe('休日'); // 憲法記念日（日）の振替
    expect(holidayName(2026, 9, 22)).toBe('休日'); // 敬老の日と秋分の日にはさまれた日
    expect(holidayName(2027, 3, 22)).toBe('休日'); // 春分の日（日）の振替
    expect(holidayName(2026, 1, 12)).toBe('成人の日');
    expect(holidayName(2027, 1, 11)).toBe('成人の日');
    expect(holidayName(2027, 9, 20)).toBe('敬老の日');
    expect(holidayName(2027, 10, 11)).toBe('スポーツの日');
    expect(holidayName(2026, 12, 25)).toBeNull();
  });
  it('ハッピーマンデーの祝日は月曜、振替休日は月曜〜水曜', () => {
    for (const [k, v] of Object.entries(HOLIDAYS)) {
      const [y, m, d] = k.split('-').map(Number);
      const dow = new Date(y, m - 1, d).getDay();
      if (['成人の日', '海の日', '敬老の日', 'スポーツの日'].includes(v)) expect(dow, k).toBe(1);
    }
  });
  it('月の日付に祝日と土日が入る', () => {
    const ds = monthDays(2027, 1);
    expect(ds.length).toBe(31);
    expect(ds[0]).toMatchObject({ day: 1, dow: 5, holiday: '元日', weekend: true });
    expect(ds[10]).toMatchObject({ day: 11, dow: 1, holiday: '成人の日', weekend: true });
    expect(ds[1].weekend).toBe(true); // 土
    expect(ds[3].weekend).toBe(false);
    expect(monthDays(2028, 2).length).toBe(29);
  });
  it('週間の区切りは月曜はじまり', () => {
    expect(weeksOfMonth(2027, 1)).toEqual([
      [1, 3],
      [4, 10],
      [11, 17],
      [18, 24],
      [25, 31],
    ]);
  });
});

describe('勤務時間', () => {
  const P = (start: string, end: string, breakMin: number, kind: Pattern['kind'] = 'work'): Pattern => ({ id: 'x', name: 'x', short: 'x', color: '#fff', start, end, breakMin, kind });
  it('実働＝終了−開始−休憩。日をまたぐ勤務も', () => {
    expect(workHours(P('09:00', '17:00', 60))).toBe(7);
    expect(workHours(P('16:00', '09:00', 120, 'night'))).toBe(15);
    expect(workHours(P('22:00', '06:00', 60, 'night'))).toBe(7);
    expect(workHours(P('', '', 0, 'off'))).toBe(0);
    expect(spanMin(P('09:00', '09:00', 0))).toBe(24 * 60);
  });
  it('深夜（22〜5 時）の時間', () => {
    expect(lateNightHours(P('09:00', '17:00', 60))).toBe(0);
    expect(lateNightHours(P('22:00', '06:00', 0, 'night'))).toBe(7);
    expect(lateNightHours(P('16:00', '09:00', 120, 'night'))).toBe(7);
    expect(lateNightHours(P('17:00', '23:00', 0))).toBe(1);
    expect(lateNightHours(P('04:00', '10:00', 0))).toBe(1);
  });
});

describe('必要人数と違反', () => {
  it('祝日は「祝」列、上書きが最優先', () => {
    const s = sheet();
    expect(requiredFor(s, 1, 5, true).late).toBe(2); // 祝
    s.rules.useHolidayColumn = false;
    expect(requiredFor(s, 1, 5, true).late).toBe(2); // 金
    expect(requiredFor(s, 4, 1, false).late).toBe(1); // 月
    s.overrides[4] = { late: 5 };
    expect(requiredFor(s, 4, 1, false).late).toBe(5);
  });
  it('違反を見つけて文章にする', () => {
    const s = sheet();
    const [a, b] = s.members;
    s.cells[a.id] = new Array(31).fill('early');
    s.wishes[a.id][2] = 'off';
    s.rules.ngPairs = [[a.id, b.id]];
    s.cells[b.id][0] = 'late';
    s.cells[s.members[2].id][3] = 'late';
    s.cells[s.members[3].id][3] = 'late';
    const vs = validate(s);
    const types = new Set(vs.map((v) => v.type));
    for (const t of ['short', 'consecutive', 'wishOff', 'ngPair', 'over']) expect(types.has(t as never), t).toBe(true);
    const wish = vs.find((v) => v.type === 'wishOff')!;
    expect(describeV(wish, s)).toBe('1/3 山田さんの希望休に勤務が入っています');
  });
  it('夜勤の翌日の勤務・明けの翌日の勤務を見つける', () => {
    const s = sheet('kaigo');
    const id = s.members[0].id;
    s.cells[id][0] = 'night';
    s.cells[id][1] = 'day';
    expect(validate(s).some((v) => v.type === 'nightRest' && v.day === 2)).toBe(true);
    s.cells[id][1] = 'ake';
    s.cells[id][2] = 'early';
    s.rules.restAfterAke = true;
    expect(validate(s).some((v) => v.type === 'akeRest' && v.day === 3)).toBe(true);
  });
});

describe('集計', () => {
  it('人ごとの日数・時間・夜勤・土日祝・人件費', () => {
    const s = sheet('kaigo');
    const m = s.members[0];
    m.wage = 1200;
    // 1/1（祝）早番、1/2（土）夜勤、1/3 明け、1/4 休み
    s.cells[m.id][0] = 'early';
    s.cells[m.id][1] = 'night';
    s.cells[m.id][2] = 'ake';
    s.cells[m.id][3] = 'off';
    const r = summarizeMembers(s)[0];
    expect(r.workDays).toBe(2);
    expect(r.hours).toBe(8 + 15);
    expect(r.nights).toBe(1);
    expect(r.weekendDays).toBe(2);
    expect(r.maxRun).toBe(3);
    expect(r.lateHours).toBe(7);
    expect(r.cost).toBe(Math.round(1200 * 23 + 1200 * 0.25 * 7));
    expect(summarizeMembers(s, false)[0].cost).toBe(1200 * 23);
    expect(r.offDays).toBe(31 - 3);
  });
  it('日ごとの過不足と合計', () => {
    const s = sheet();
    s.cells[s.members[0].id][3] = 'early';
    const d = summarizeDays(s)[3]; // 1/4（月）
    expect(d.count.early).toBe(1);
    expect(d.need.early).toBe(2);
    expect(d.diff).toEqual({ early: -1, late: -1 });
    expect(d.total).toBe(1);
    expect(d.hours).toBe(7);
    const t = totals(s);
    expect(t.workDays).toBe(1);
    expect(t.short).toBeGreaterThan(0);
  });
});

describe('CSV・iCal', () => {
  const s = sheet();
  s.title = '本店, 1月';
  s.cells[s.members[0].id][0] = 'early';
  s.cells[s.members[0].id][1] = 'late';
  it('CSV: 見出し・記号・集計・人数。Excel 用は BOM と CRLF', () => {
    const csv = toCsv(s);
    const lines = csv.trimEnd().split('\n');
    expect(lines[0].startsWith('氏名,1/1(金・祝),1/2(土),1/3(日),1/4(月)')).toBe(true);
    expect(lines[0].endsWith(',勤務日数,勤務時間,夜勤,土日祝')).toBe(true);
    expect(lines[1].startsWith('山田,早,遅,,')).toBe(true);
    expect(lines[1].endsWith(',2,14,0,2')).toBe(true);
    expect(lines[s.members.length + 1].startsWith('早番の人数,1,0,0')).toBe(true);
    const x = toCsv(s, { excel: true, label: 'name' });
    expect(x.startsWith('﻿氏名,')).toBe(true);
    expect(x.includes('\r\n山田,早番,遅番,')).toBe(true);
    expect(x.endsWith('\r\n')).toBe(true);
  });
  it('CSV: カンマや引用符はエスケープ', () => {
    const t = sheet();
    t.members[0].name = '山田, "太郎"';
    expect(toCsv(t).split('\n')[1].startsWith('"山田, ""太郎""",')).toBe(true);
    expect(patternsCsv(t).split('\n')[1]).toBe('早,早番,09:00,17:00,60,勤務');
  });
  it('iCal: VCALENDAR・時刻つき VEVENT・日をまたぐ夜勤・CRLF・エスケープ', () => {
    const k = sheet('kaigo');
    const id = k.members[0].id;
    k.title = '2F; 介護, 1月';
    k.cells[id][0] = 'early';
    k.cells[id][1] = 'night';
    k.cells[id][2] = 'ake';
    k.cells[id][3] = 'off';
    const ics = toIcs(k, id, { now: new Date('2026-12-01T01:02:03Z') });
    expect(ics.startsWith('BEGIN:VCALENDAR\r\nVERSION:2.0\r\n')).toBe(true);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
    expect(ics.match(/BEGIN:VEVENT/g)!.length).toBe(3); // 早番・夜勤・明け（休みは入れない）
    expect(ics).toContain('DTSTART;TZID=Asia/Tokyo:20270101T070000\r\nDTEND;TZID=Asia/Tokyo:20270101T160000');
    expect(ics).toContain('DTSTART;TZID=Asia/Tokyo:20270102T160000\r\nDTEND;TZID=Asia/Tokyo:20270103T090000');
    expect(ics).toContain('DTSTART;VALUE=DATE:20270103\r\nDTEND;VALUE=DATE:20270104');
    expect(ics).toContain('DTSTAMP:20261201T010203Z');
    expect(ics).toContain('SUMMARY:早番（2F\\; 介護\\, 1月）');
    expect(ics).toContain('UID:s1-m1-20270101@kinmu');
    for (const line of ics.split('\r\n')) expect(new TextEncoder().encode(line).length).toBeLessThanOrEqual(75);
    const withOff = toIcs(k, id, { includeOff: true, now: new Date(0) });
    expect(withOff.match(/BEGIN:VEVENT/g)!.length).toBe(4);
    expect(withOff).toContain('TRANSP:TRANSPARENT');
  });
  it('iCal: 月末の夜勤は翌月にまたぐ', () => {
    const k = sheet('kaigo');
    k.cells.m1[30] = 'night';
    expect(toIcs(k, 'm1', { now: new Date(0) })).toContain('DTEND;TZID=Asia/Tokyo:20270201T090000');
  });
  it('長い行は 75 オクテットで折り返す（文字の途中で切らない）', () => {
    const long = 'SUMMARY:' + 'あ'.repeat(60);
    const f = foldLine(long);
    expect(f.split('\r\n ').join('')).toBe(long);
    for (const l of f.split('\r\n')) expect(new TextEncoder().encode(l).length).toBeLessThanOrEqual(75);
  });
});

describe('希望休の受付', () => {
  it('受付 URL の往復（日本語も）', () => {
    const s = sheet();
    const req = makeRequest(s, '12/20 まで');
    const hash = requestHash(req);
    expect(hash.startsWith('#kibou=')).toBe(true);
    expect(parseRequestHash(hash)).toEqual(req);
    expect(parseRequestHash('#kibou=壊れた')).toBeNull();
    expect(parseRequestHash('#x=1')).toBeNull();
    expect(b64urlDecode(b64urlEncode('シフト 🗓'))).toBe('シフト 🗓');
  });
  it('返信の文字列を読み取って取り込む（記号・手書き・別の月・知らない名前）', () => {
    const s = sheet();
    const r1 = replyText({ v: 1, y: 2027, m: 1, n: '佐藤', o: [3, 7], s: { 早: [10] }, c: '午前のみ' });
    expect(r1).toContain('休み希望: 3, 7');
    const text = [r1, '鈴木 5,6、20-22', '高橋: 9', 'だれか 1', replyText({ v: 1, y: 2027, m: 2, n: '田中', o: [1], s: {} })].join('\n');
    const parsed = parseReplies(text);
    expect(parsed.map((p) => p.name)).toEqual(['佐藤', '鈴木', '高橋', 'だれか', '田中']);
    expect(parsed[1].off).toEqual([5, 6, 20, 21, 22]);
    const r = applyReplies(s, parsed);
    expect(r.applied).toEqual(['佐藤', '鈴木', '高橋']);
    expect(r.unknown).toEqual(['だれか']);
    expect(r.wrongMonth).toEqual(['田中']);
    const sato = r.sheet.members.find((m) => m.name === '佐藤')!.id;
    expect(r.sheet.wishes[sato][2]).toBe('off');
    expect(r.sheet.wishes[sato][9]).toBe('early');
    expect(r.sheet.wishes[sato].filter(Boolean).length).toBe(3);
  });
  it('人が読める部分だけ（KINMU1 行がない）でも読める', () => {
    const p = parseReplies('【希望】2027年1月 山田\n休み希望: 1, 2\n遅 希望: 5');
    expect(p).toEqual([{ name: '山田', off: [1, 2], shifts: { 遅: [5] }, comment: '' }]);
  });
});

describe('編集（範囲・固定・希望・コピー・貼り付け）', () => {
  it('範囲に入れると固定され、消すと固定が外れる', () => {
    const s = sheet();
    const a = assign(s, { r0: 0, c0: 0, r1: 1, c1: 2 }, 'early', true);
    expect(a.cells.m1.slice(0, 3)).toEqual(['early', 'early', 'early']);
    expect(a.locks.m2.slice(0, 3)).toEqual([true, true, true]);
    expect(s.cells.m1[0]).toBe(''); // 元は変えない
    const b = assign(a, { r0: 0, c0: 0, r1: 0, c1: 0 }, '', true);
    expect(b.locks.m1[0]).toBe(false);
    const c = toggleLock(b, { r0: 0, c0: 0, r1: 0, c1: 1 });
    expect(c.locks.m1.slice(0, 2)).toEqual([true, true]);
    const w = toggleWishOff(c, { r0: 2, c0: 4, r1: 2, c1: 5 });
    expect(w.wishes.m3.slice(4, 6)).toEqual(['off', 'off']);
    expect(toggleWishOff(w, { r0: 2, c0: 4, r1: 2, c1: 5 }).wishes.m3.slice(4, 6)).toEqual(['', '']);
  });
  it('コピーと貼り付け（はみ出しは捨てる）、タブ区切りの読み書き', () => {
    let s = assign(sheet(), { r0: 0, c0: 0, r1: 0, c1: 1 }, 'late', false);
    const data = copyRect(s, { r0: 0, c0: 0, r1: 1, c1: 1 });
    expect(data).toEqual([['late', 'late'], ['', '']]);
    s = pasteAt(s, 5, 30, data, false);
    expect(s.cells.m6[30]).toBe('late');
    expect(toTsv(s, [['early', 'off', '']])).toBe('早\t休\t');
    const t = parseTsv(s, '早\t遅番\t？\r\n休\t\t有\n');
    expect(t.data).toEqual([['early', 'late', ''], ['off', '', 'yukyu']]);
    expect(t.unknown).toBe(1);
  });
  it('自動作成の結果は固定セルを上書きしない', () => {
    const s = assign(sheet(), { r0: 0, c0: 0, r1: 0, c1: 0 }, 'late', true);
    const out = applySolved(s, { m1: new Array(31).fill('early') });
    expect(out.cells.m1[0]).toBe('late');
    expect(out.cells.m1[1]).toBe('early');
  });
  it('元に戻す・やり直し', () => {
    const h = new History<number>(3);
    h.push(1);
    h.push(2);
    expect(h.undo(3)).toBe(2);
    expect(h.undo(2)).toBe(1);
    expect(h.undo(1)).toBeNull();
    expect(h.redo(1)).toBe(2);
    h.push(9);
    expect(h.canRedo).toBe(false);
  });
});

describe('印刷レイアウト（mm）', () => {
  it('A4 横・A3 横の印刷範囲と列の幅の合計', () => {
    for (const paper of ['A4', 'A3'] as const) {
      for (const days of [28, 30, 31]) {
        const L = printLayout({ paper, days, members: 10, footRows: 3, summary: true, note: true });
        expect(L.contentW).toBe(PAPER_MM[paper].w - PRINT_MARGIN_MM * 2);
        expect(L.nameW + L.dayW * days + L.sumW * L.sumCols).toBeCloseTo(L.contentW, 6);
        expect(L.rowH).toBeGreaterThanOrEqual(5);
        expect(L.cellPt).toBeGreaterThanOrEqual(6);
      }
    }
    expect(printLayout({ paper: 'A4', days: 31, members: 10, footRows: 3, summary: true, note: false }).contentW).toBe(281);
    expect(pageCss('A3')).toBe('@page{size:A3 landscape;margin:8mm}');
  });
  it('人数が少ないと行が高く、多いと低くなる（下限 5mm）', () => {
    const few = printLayout({ paper: 'A4', days: 31, members: 5, footRows: 2, summary: true, note: false });
    const many = printLayout({ paper: 'A4', days: 31, members: 40, footRows: 2, summary: true, note: false });
    expect(few.rowH).toBeGreaterThan(many.rowH);
    expect(many.rowH).toBe(5);
  });
});

describe('テンプレート・保存', () => {
  it('どのテンプレートも必要人数が勤務パターンにそろっている', () => {
    for (const t of TEMPLATES) {
      const s = createSheet({ year: 2027, month: 2, template: t.id });
      expect(Object.keys(s.requirements).sort(), t.id).toEqual(s.patterns.filter((p) => p.kind === 'work' || p.kind === 'night').map((p) => p.id).sort());
      expect(s.patterns.some((p) => p.kind === 'off'), t.id).toBe(true);
      expect(s.cells[s.members[0].id].length).toBe(28);
    }
  });
  it('壊れたデータを直す（日数・知らないパターン・削除したメンバーの組み合わせ）', () => {
    const s = sheet();
    s.cells.m1 = ['early', 'nope', ...new Array(40).fill('late')];
    s.rules.ngPairs = [['m1', 'zz']];
    const n = normalizeSheet(s);
    expect(n.cells.m1.length).toBe(31);
    expect(n.cells.m1[1]).toBe('');
    expect(n.rules.ngPairs).toEqual([]);
  });
  it('バックアップの往復', () => {
    const a = sheet();
    const b = sheet('kaigo');
    const text = JSON.stringify(makeBackup([a, b], new Date(0)));
    const back = parseBackup(text)!;
    expect(back.map((x) => x.patterns.length)).toEqual([a.patterns.length, b.patterns.length]);
    expect(parseBackup(JSON.stringify(a))!.length).toBe(1);
    expect(parseBackup('{"app":"other"}')).toBeNull();
    expect(parseBackup('壊れた')).toBeNull();
  });
});
