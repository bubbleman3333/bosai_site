import { describe, expect, it } from 'vitest';
import { importTimecard, parseCsv, timecardToCsv } from '../src/core/csv.ts';
import { monthOf, payHours, timecardRows } from '../src/core/summary.ts';
import { addMonths, fmtHM, parseDate, parseDuration, parseTime, roundMonth30 } from '../src/core/time.ts';
import { calcDay, classifyMonth, minBreak, parseBreak, type MonthDay, type Rules } from '../src/core/work.ts';

const day = (start: string, end: string, brk = '') => calcDay({ start, end, brk });

describe('時刻の読み取り', () => {
  it('いろいろな書き方', () => {
    expect(parseTime('9:00')).toBe(540);
    expect(parseTime('09:30')).toBe(570);
    expect(parseTime('０９：３０')).toBe(570);
    expect(parseTime('930')).toBe(570);
    expect(parseTime('1730')).toBe(1050);
    expect(parseTime('9時30分')).toBe(570);
    expect(parseTime('18時')).toBe(1080);
    expect(parseTime('9')).toBe(540);
    expect(parseTime('25:00')).toBe(1500);
    expect(parseTime('9:60')).toBeNull();
    expect(parseTime('abc')).toBeNull();
    expect(parseTime('')).toBeNull();
  });
  it('時間の長さ', () => {
    expect(parseDuration('60')).toBe(60);
    expect(parseDuration('45分')).toBe(45);
    expect(parseDuration('1:00')).toBe(60);
    expect(parseDuration('1時間30分')).toBe(90);
    expect(parseDuration('1.5h')).toBe(90);
    expect(parseDuration('x')).toBeNull();
  });
  it('休憩は長さと時刻の範囲を読む', () => {
    expect(parseBreak('60')).toEqual({ ranges: [], minutes: 60, ok: true });
    expect(parseBreak('12:00-13:00, 15')).toEqual({ ranges: [[720, 780]], minutes: 15, ok: true });
    expect(parseBreak('23:30〜0:30').ranges).toEqual([[1410, 1470]]);
    expect(parseBreak('ひる').ok).toBe(false);
  });
  it('日付', () => {
    expect(parseDate('2026/12/1')).toBe('2026-12-01');
    expect(parseDate('12/5（土）', 2026)).toBe('2026-12-05');
    expect(parseDate('2026-02-30')).toBeNull();
    expect(addMonths('2026-08-31', 6)).toBe('2027-02-28');
    expect(addMonths('2027-08-31', 6)).toBe('2028-02-29');
    expect(addMonths('2026-04-01', 6)).toBe('2026-10-01');
  });
});

describe('1 日の実働', () => {
  it('9:00〜18:00 休憩 60 分 → 8 時間', () => {
    const d = day('9:00', '18:00', '60');
    expect(d.work).toBe(480);
    expect(d.night).toBe(0);
    expect(d.breakShort).toBe(0);
  });
  it('日をまたぐ夜勤 22:00〜翌 7:00 休憩 2:00-3:00 → 実働 8 時間・深夜 6 時間', () => {
    const d = day('22:00', '7:00', '2:00-3:00');
    expect(d.overnight).toBe(true);
    expect(d.span).toBe(540);
    expect(d.work).toBe(480);
    expect(d.night).toBe(360);
  });
  it('休憩を長さだけで入れたときは深夜でない時間から引く', () => {
    const d = day('17:00', '2:00', '60');
    expect(d.work).toBe(480);
    // 22:00〜2:00 の 4 時間は深夜のまま
    expect(d.night).toBe(240);
  });
  it('深夜の境界（5:00 ちょうどで終わる・22:00 ちょうどに始まる）', () => {
    expect(day('4:00', '6:00').night).toBe(60);
    expect(day('21:00', '23:00').night).toBe(60);
    expect(day('0:00', '5:00').night).toBe(300);
  });
  it('25:00 のような書き方でも翌日として読む', () => {
    expect(day('18:00', '25:00').work).toBe(420);
  });
  it('丸め: 出勤は切り上げ・退勤は切り捨て（15 分）', () => {
    const d = calcDay({ start: '8:52', end: '18:07', brk: '60' }, { mode: 'daily', unit: 15 });
    expect(d.start).toBe(540);
    expect(d.end).toBe(1080);
    expect(d.work).toBe(480);
    const d30 = calcDay({ start: '9:01', end: '17:59', brk: '' }, { mode: 'daily', unit: 30 });
    // 9:01→9:30、17:59→17:30（丸めなしなら 8 時間 58 分）
    expect(d30.work).toBe(480);
    // 丸めなし
    expect(calcDay({ start: '8:52', end: '18:07', brk: '60' }).work).toBe(495);
  });
  it('1 か月の合計の丸め（30 分未満切り捨て・30 分以上切り上げ）', () => {
    expect(roundMonth30(10 * 60 + 29)).toBe(600);
    expect(roundMonth30(10 * 60 + 30)).toBe(660);
    expect(roundMonth30(0)).toBe(0);
  });
  it('休憩の最低（6 時間超 45 分・8 時間超 60 分）', () => {
    expect(minBreak(360)).toBe(0);
    expect(minBreak(361)).toBe(45);
    expect(minBreak(480)).toBe(45);
    expect(minBreak(481)).toBe(60);
    expect(day('9:00', '18:00', '30').breakShort).toBe(60);
    expect(day('9:00', '16:00', '').breakShort).toBe(45);
  });
  it('読めない入力・空', () => {
    expect(day('', '').empty).toBe(true);
    expect(day('9:00', '').error).toBeTruthy();
    expect(day('9:00', '18:00', 'あ').error).toContain('休憩');
    expect(fmtHM(495)).toBe('8:15');
  });
});

const RULES: Rules = { shotei: 480, weekStart: 0, legalDow: 0, offDows: [6] };
const md = (date: string, start: string, end: string, brk = '60', kind: MonthDay['kind'] = 'auto'): MonthDay => ({ date, kind, calc: calcDay({ start, end, brk }) });

describe('法定内・法定外の分け方', () => {
  it('所定 7 時間・実働 9 時間 → 所定内 7・法定内残業 1・法定外 1', () => {
    const r = classifyMonth([md('2026-12-01', '9:00', '19:00')], { ...RULES, shotei: 420 });
    expect(r.total.reg).toBe(420);
    expect(r.total.inOT).toBe(60);
    expect(r.total.ot).toBe(60);
  });
  it('週 40 時間: 月〜金 8 時間 + 所定休日（土）6 時間 → 土曜の 6 時間は法定外', () => {
    // 2026-12-06 は日曜。12/7（月）〜12/12（土）
    const days = ['07', '08', '09', '10', '11'].map((d) => md(`2026-12-${d}`, '9:00', '18:00'));
    days.push(md('2026-12-12', '9:00', '15:00', ''));
    const r = classifyMonth(days, RULES);
    expect(r.total.reg).toBe(2400);
    expect(r.total.ot).toBe(360);
    expect(r.total.weekOT).toBe(360);
    expect(r.rows.at(-1)!.resolved).toBe('off');
  });
  it('所定休日の労働でも週 40 時間以内なら法定内残業', () => {
    const days = ['07', '08', '09'].map((d) => md(`2026-12-${d}`, '9:00', '18:00'));
    days.push(md('2026-12-12', '9:00', '13:00', ''));
    const r = classifyMonth(days, RULES);
    expect(r.total.inOT).toBe(240);
    expect(r.total.ot).toBe(0);
  });
  it('法定休日（日曜）の労働は休日労働で、8 時間を超えても時間外にしない・週の時間に入れない', () => {
    const r = classifyMonth([md('2026-12-06', '9:00', '20:00')], RULES);
    expect(r.total.hol).toBe(600);
    expect(r.total.ot).toBe(0);
    expect(r.holDays).toBe(1);
  });
  it('区分を手で決めると曜日より優先', () => {
    const r = classifyMonth([md('2026-12-08', '9:00', '18:00', '60', 'legal')], RULES);
    expect(r.total.hol).toBe(480);
  });
  it('深夜の内訳（時間外 + 深夜）', () => {
    // 9:00〜24:00 休憩 60 → 実働 14 時間。8 時間を超えた 6 時間が時間外、うち 22〜24 時の 2 時間が深夜
    const r = classifyMonth([md('2026-12-01', '9:00', '0:00')], RULES);
    expect(r.total.ot).toBe(360);
    expect(r.total.nightOT).toBe(120);
    expect(r.total.night).toBe(120);
  });
  it('月 60 時間を超えた分は ot60（深夜の分も分ける）', () => {
    // 平日 12 時間 × 15 日 → 時間外 4 時間 × 15 = 60 時間ちょうど、16 日目から 60 時間超
    const dates = ['01', '02', '03', '04', '07', '08', '09', '10', '11', '14', '15', '16', '17', '18', '21', '22', '23'];
    const days = dates.map((d) => md(`2026-12-${d}`, '9:00', '22:00'));
    days.push(md('2026-12-24', '13:00', '2:00'));
    const r = classifyMonth(days, RULES);
    expect(r.total.ot).toBe(3600);
    expect(r.total.ot60).toBe(2 * 240 + 240);
    // 12/24 の時間外 4 時間（22:00〜2:00）はすべて 60 時間超かつ深夜
    expect(r.total.nightOT60).toBe(240);
  });
});

describe('タイムカードの取り込み', () => {
  it('見出しつき CSV（列の並びが違っても読む）', () => {
    const csv = '﻿出勤,退勤,日付,休憩,区分\n9:00,18:00,2026/12/1,60,\n22:00,7:00,2026/12/2,"2:00-3:00",\n9:00,12:00,2026/12/6,,法定休日\n';
    const r = importTimecard(csv, '2026-12');
    expect(r.errors).toEqual([]);
    expect(r.days.map((d) => d.date)).toEqual(['2026-12-01', '2026-12-02', '2026-12-06']);
    expect(r.days[1].entry.brk).toBe('2:00-3:00');
    expect(r.days[2].entry.kind).toBe('legal');
  });
  it('Excel からの貼り付け（タブ区切り・日だけ・曜日の列つき）', () => {
    const tsv = '1\t火\t9:00\t18:00\t1:00\n2\t水\t8:30\t17:30\t60\n';
    const r = importTimecard(tsv, '2026-12');
    expect(r.errors).toEqual([]);
    expect(r.days[0]).toEqual({ date: '2026-12-01', entry: { start: '9:00', end: '18:00', brk: '1:00', kind: 'auto', memo: '' } });
    expect(r.days[1].entry.start).toBe('8:30');
  });
  it('空白区切り・月/日・全角', () => {
    const r = importTimecard('12/3 ９：００ １８：００ ６０\n12/40 9:00 18:00', '2026-12');
    expect(r.days).toHaveLength(1);
    expect(r.days[0].entry.start).toBe('9:00');
    expect(r.errors[0]).toContain('2 行目');
  });
  it('必要な列がない CSV はエラー', () => {
    expect(importTimecard('日付,メモ\n2026/12/1,a', '2026-12').errors[0]).toContain('列が見つかりません');
  });
  it('CSV 出力: BOM・見出し・CSV インジェクション対策・読み直せる', () => {
    const days = { '2026-12-01': { start: '9:00', end: '18:00', brk: '60', kind: 'auto' as const, memo: '=SUM(A1)' } };
    const m = monthOf(days, '2026-12', RULES, { mode: 'none', unit: 15 });
    const csv = timecardToCsv(timecardRows(m, days));
    expect(csv.startsWith('﻿日付,出勤,退勤')).toBe(true);
    expect(csv).toContain("'=SUM(A1)");
    const rows = parseCsv(csv);
    expect(rows[1].slice(0, 4)).toEqual(['2026-12-01', '9:00', '18:00', '60']);
    expect(rows[1][7]).toBe('8:00');
    expect(importTimecard(csv, '2026-12').days[0].entry.end).toBe('18:00');
  });
  it('payHours: 月の合計の丸め', () => {
    const days = { '2026-12-01': { start: '9:00', end: '18:40', brk: '60', kind: 'auto' as const, memo: '' } };
    const m = monthOf(days, '2026-12', RULES, { mode: 'month30', unit: 15 });
    expect(m.total.ot).toBe(40);
    expect(payHours(m, { mode: 'month30', unit: 15 }).ot).toBe(60);
    expect(payHours(m, { mode: 'none', unit: 15 }).ot).toBe(40);
  });
});
