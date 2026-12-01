import { describe, expect, it } from 'vitest';
import { decodeBytes, guessCategory, parseCsv, parseDate, readStatement, toCsv } from '../src/core/csv.ts';
import { newBook } from '../src/core/defaults.ts';
import { addDay, earned, nudge, streak, updateBadges } from '../src/core/habit.ts';
import { applyRecurring, initialDone, nextOccurrence, occurrences, upcomingStatements } from '../src/core/recurring.ts';
import { STORAGE_KEY, fromBackup, load, migrate, save, toBackup } from '../src/core/store.ts';
import type { Book, Recurring } from '../src/core/types.ts';

const rec = (o: Partial<Recurring>): Recurring => ({ id: 'r1', kind: 'expense', amount: 80000, cat: 'rent', pay: 'bank', memo: '家賃', every: 'monthly', day: 27, month: 1, start: '2026-10-01', done: '2026-09-30', ...o });

describe('定期の自動追加', () => {
  it('毎月: 開始日から今日までの分を追加し、二度目は足さない', () => {
    const b = newBook('main', 't');
    b.recurring = [rec({})];
    const r1 = applyRecurring(b, '2026-12-01', 1);
    expect(r1.added.map((e) => e.date)).toEqual(['2026-10-27', '2026-11-27']);
    expect(r1.book.recurring[0].done).toBe('2026-12-01');
    expect(r1.added[0]).toMatchObject({ amount: 80000, cat: 'rent', recurId: 'r1', memo: '家賃' });
    const r2 = applyRecurring(r1.book, '2026-12-01', 2);
    expect(r2.added).toEqual([]);
    expect(r2.book).toBe(r1.book);
    const r3 = applyRecurring(r1.book, '2026-12-27', 3);
    expect(r3.added.map((e) => e.date)).toEqual(['2026-12-27']);
    expect(r3.book.entries.length).toBe(3);
  });
  it('31 日指定は月末に。うるう年の 2 月も', () => {
    expect(occurrences(rec({ day: 31, start: '2028-01-01' }), '2027-12-31', '2028-04-30')).toEqual(['2028-01-31', '2028-02-29', '2028-03-31', '2028-04-30']);
  });
  it('毎年: 指定の月日', () => {
    expect(occurrences(rec({ every: 'yearly', month: 4, day: 1, start: '2025-01-01' }), '2024-12-31', '2027-12-31')).toEqual(['2025-04-01', '2026-04-01', '2027-04-01']);
  });
  it('一時停止中は追加しない・今日登録したものは今日の分から', () => {
    const b = newBook('main', 't');
    b.recurring = [rec({ paused: true }), rec({ id: 'r2', day: 1, start: '2026-12-01', done: initialDone('2026-12-01') })];
    const r = applyRecurring(b, '2026-12-01', 1);
    expect(r.added.map((e) => `${e.recurId}:${e.date}`)).toEqual(['r2:2026-12-01']);
    expect(nextOccurrence(r.book.recurring[1], '2026-12-01')).toBe('2027-01-01');
  });
  it('すでに同じ定期・同じ日の記録があれば足さない（復元したデータなど）', () => {
    const b = newBook('main', 't');
    b.recurring = [rec({})];
    b.entries = [{ id: 'x', date: '2026-10-27', amount: 80000, kind: 'expense', cat: 'rent', pay: 'bank', memo: '', recurId: 'r1', at: 0 }];
    expect(applyRecurring(b, '2026-11-30').added.map((e) => e.date)).toEqual(['2026-11-27']);
  });
});

describe('クレジットカードの引き落とし', () => {
  it('末締め・翌月 27 日払い', () => {
    const b = newBook('main', 't');
    b.cards = [{ id: 'k1', name: 'Aカード', close: 31, pay: 27, lag: 1 }];
    b.entries = [
      { id: '1', date: '2026-11-03', amount: 5000, kind: 'expense', cat: 'food', pay: 'card', cardId: 'k1', memo: '', at: 0 },
      { id: '2', date: '2026-11-30', amount: 3000, kind: 'expense', cat: 'food', pay: 'card', cardId: 'k1', memo: '', at: 0 },
      { id: '3', date: '2026-12-01', amount: 700, kind: 'expense', cat: 'food', pay: 'card', cardId: 'k1', memo: '', at: 0 },
      { id: '4', date: '2026-11-05', amount: 999, kind: 'expense', cat: 'food', pay: 'cash', memo: '', at: 0 },
    ];
    const s = upcomingStatements(b, b.cards[0], '2026-12-01');
    expect(s.map((x) => [x.from, x.to, x.payDate, x.amount])).toEqual([
      ['2026-11-01', '2026-11-30', '2026-12-27', 8000],
      ['2026-12-01', '2026-12-31', '2027-01-27', 700],
    ]);
  });
  it('15 日締め・翌月 10 日払い', () => {
    const b = newBook('main', 't');
    const card = { id: 'k', name: 'B', close: 15, pay: 10, lag: 1 };
    const s = upcomingStatements(b, card, '2026-12-11');
    expect(s[0]).toMatchObject({ from: '2026-11-16', to: '2026-12-15', payDate: '2027-01-10' });
  });
});

describe('CSV の取り込み', () => {
  const b = newBook('main', 't');
  it('ダブルクォート・改行・タブ区切り', () => {
    expect(parseCsv('a,"b,c","d""e"\r\n1,"x\ny",3\n')).toEqual([['a', 'b,c', 'd"e'], ['1', 'x\ny', '3']]);
    expect(parseCsv('a\tb\n1\t2')).toEqual([['a', 'b'], ['1', '2']]);
  });
  it.each([
    ['2026/12/01', '2026-12-01'],
    ['2026-12-1', '2026-12-01'],
    ['2026年12月1日', '2026-12-01'],
    ['20261201', '2026-12-01'],
    ['26/12/01', '2026-12-01'],
    ['2026/02/30', null],
    ['12/01', null],
  ])('日付 %s', (s, v) => expect(parseDate(s)).toBe(v));

  it('銀行の明細（お引出し・お預入れ・摘要）', () => {
    const csv = '口座番号,1234567\n日付,摘要,お引出し,お預入れ,残高\n2026/11/25,給与,,"250,000","300,000"\n2026/11/27,ﾃﾞﾝｷ 東京電力,"8,200",,"291,800"\n2026/11/27,家賃,"80,000",,"211,800"\n合計,,,,\n';
    const r = readStatement(csv, b, 'bank');
    expect(r.rows.map((x) => [x.date, x.kind, x.amount, x.cat, x.pay])).toEqual([
      ['2026-11-25', 'income', 250000, 'salary', 'bank'],
      ['2026-11-27', 'expense', 8200, 'utility', 'bank'],
      ['2026-11-27', 'expense', 80000, 'rent', 'bank'],
    ]);
    expect(r.skipped).toBe(1);
  });
  it('カードの明細（ご利用日・ご利用店名・ご利用金額）', () => {
    const csv = 'ご利用日,ご利用店名,ご利用金額,支払区分\n2026/11/02,セブン－イレブン,598,1回\n2026/11/03,NETFLIX.COM,1590,1回\n2026/11/04,スターバックス,650,1回\n2026/11/05,ふしぎな店,1000,1回\n';
    const r = readStatement(csv, b, 'card');
    expect(r.rows.map((x) => [x.cat, x.amount, x.pay])).toEqual([
      ['food', 598, 'card'],
      ['subsc', 1590, 'card'],
      ['eatout', 650, 'card'],
      ['other', 1000, 'card'],
    ]);
  });
  it('符号つきの金額の列（マイナスは支出・プラスは収入）', () => {
    const r = readStatement('日付,内容,金額\n2026-11-01,ローソン,-420\n2026-11-02,返金,300\n', b);
    expect(r.rows.map((x) => [x.kind, x.amount])).toEqual([
      ['expense', 420],
      ['income', 300],
    ]);
  });
  it('見出しがない CSV も、日付と金額の列を見つける', () => {
    const r = readStatement('2026/11/01,ドラッグストア,1200\n2026/11/02,ダイソー,330\n', b, 'cash');
    expect(r.rows.map((x) => [x.date, x.cat, x.amount])).toEqual([
      ['2026-11-01', 'daily', 1200],
      ['2026-11-02', 'daily', 330],
    ]);
    expect(r.format).toContain('見出しなし');
  });
  it('Shift_JIS のファイルも読める', () => {
    // 「日付」を Shift_JIS で
    const sjis = new Uint8Array([0x93, 0xfa, 0x95, 0x74]);
    expect(decodeBytes(sjis)).toBe('日付');
    expect(decodeBytes(new TextEncoder().encode('﻿日付'))).toBe('日付');
  });
  it('すでにある記録と同じ日・同じ金額は重複の印', () => {
    const bb = newBook('main', 't');
    bb.entries = [{ id: 'a', date: '2026-11-02', amount: 598, kind: 'expense', cat: 'food', pay: 'card', memo: '', at: 0 }];
    const r = readStatement('ご利用日,ご利用店名,ご利用金額\n2026/11/02,セブン,598\n2026/11/02,セブン,598\n', bb, 'card');
    expect(r.rows.map((x) => x.dup)).toEqual([true, false]);
  });
  it('書き出した CSV をそのまま読み戻せる（カテゴリ名・支払方法）', () => {
    const bb = newBook('main', 't');
    bb.entries = [
      { id: 'a', date: '2026-11-02', amount: 598, kind: 'expense', cat: 'eatout', pay: 'emoney', memo: 'ランチ, 同僚と', at: 0 },
      { id: 'b', date: '2026-11-25', amount: 250000, kind: 'income', cat: 'salary', pay: 'bank', memo: '=SUM(1)', at: 0 },
    ];
    const csv = toCsv(bb);
    expect(csv.split('\r\n')[0]).toBe('日付,種類,カテゴリ,金額,支払方法,カード,メモ');
    expect(csv).toContain(`"'=SUM(1)"`);
    const r = readStatement(csv, newBook('x', 'x'));
    expect(r.rows.map((x) => [x.date, x.kind, x.cat, x.amount, x.pay, x.memo])).toEqual([
      ['2026-11-02', 'expense', 'eatout', 598, 'emoney', 'ランチ, 同僚と'],
      ['2026-11-25', 'income', 'salary', 250000, 'bank', "'=SUM(1)"],
    ]);
  });
  it('カテゴリの推測', () => {
    expect(guessCategory('ＪＲ東日本 モバイルＳｕｉｃａ', b.categories, 'expense')).toBe('transport');
    expect(guessCategory('なにか', b.categories, 'expense')).toBeNull();
  });
});

describe('連続記録日数・案内・バッジ', () => {
  it('今日まだでも昨日まで続いていれば続いている', () => {
    const days = ['2026-11-27', '2026-11-28', '2026-11-29', '2026-11-30'];
    expect(streak(days, '2026-12-01')).toEqual({ current: 4, best: 4, todayDone: false });
    expect(streak(addDay(days, '2026-12-01'), '2026-12-01')).toEqual({ current: 5, best: 5, todayDone: true });
    expect(streak(days, '2026-12-02').current).toBe(0);
    expect(streak(['2026-01-01', '2026-01-02', '2026-01-03', '2026-02-01'], '2026-02-01')).toEqual({ current: 1, best: 3, todayDone: true });
  });
  it('つけ忘れの案内', () => {
    expect(nudge([], '2026-12-01', false).kind).toBe('welcome');
    expect(nudge(['2026-12-01'], '2026-12-01', true).kind).toBe('none');
    expect(nudge(['2026-11-30'], '2026-12-01', true).kind).toBe('yesterday');
    expect(nudge(['2026-11-20'], '2026-12-01', true)).toEqual({ kind: 'back', days: 11 });
  });
  it('バッジ: 新しく獲得したものだけ返す', () => {
    const facts = { streakBest: 7, entries: 3, hasBudget: true, keptMonth: false, saver20: false, hasRecurring: false, backedUp: false, reviewed: false };
    expect(earned(facts)).toEqual(['first', 'streak3', 'streak7', 'budget']);
    const r1 = updateBadges({ days: [], badges: { first: '2026-11-01' } }, facts, '2026-12-01');
    expect(r1.fresh).toEqual(['streak3', 'streak7', 'budget']);
    expect(r1.habit.badges.first).toBe('2026-11-01');
    expect(updateBadges(r1.habit, facts, '2026-12-02').fresh).toEqual([]);
  });
});

describe('保存・データ移行・バックアップ', () => {
  it('version 1（家計簿 1 つの形）から移行する', () => {
    const v1 = {
      entries: [
        { id: 'a', date: '2026-11-01', amount: 500, kind: 'expense', cat: 'food', pay: 'cash', memo: 'パン', at: 1 },
        { id: 'b', date: '2026-13-01', amount: 500 },
        { id: 'c', date: '2026-11-02', amount: -1 },
      ],
      settings: { startDay: 25, budget: 150000, budgets: { food: 30000 }, theme: 'dark' },
      logDays: ['2026-11-01', 'x'],
    };
    const s = migrate(v1);
    expect(s.version).toBe(2);
    expect(s.books.length).toBe(1);
    expect(s.books[0].entries.map((e) => e.id)).toEqual(['a']);
    expect(s.books[0].settings).toMatchObject({ monthStart: 25, budget: 150000, catBudget: { food: 30000 } });
    expect(s.books[0].categories.length).toBeGreaterThan(10);
    expect(s.settings.theme).toBe('dark');
    expect(s.habit.days).toEqual(['2026-11-01']);
  });
  it('壊れた値・知らない値は直すか捨てる', () => {
    expect(migrate(null).books[0].name).toBe('わたしの家計簿');
    expect(migrate('x').books.length).toBe(1);
    const s = migrate({ version: 2, books: [{ id: 'a', name: '', entries: 'x', settings: { monthStart: 99, budget: 'abc' } }, { id: 'a', name: '家族' }], current: 'zzz', settings: { theme: 'neon', lock: { salt: 's', hash: 'bad' } }, habit: { badges: { first: 'x', budget: '2026-11-01' } } });
    expect(s.books.map((b) => b.id)).toEqual(['a', 'a-1']);
    expect(s.books[0].settings).toMatchObject({ monthStart: 31, budget: 0 });
    expect(s.current).toBe('a');
    expect(s.settings).toEqual({ theme: 'auto', stayAfterSave: false });
    expect(s.habit.badges).toEqual({ budget: '2026-11-01' });
  });
  it('保存して読み戻す', () => {
    const mem = new Map<string, string>();
    const st = { getItem: (k: string) => mem.get(k) ?? null, setItem: (k: string, v: string) => void mem.set(k, v) };
    const s = migrate({});
    s.books[0].entries.push({ id: 'z', date: '2026-12-01', amount: 100, kind: 'expense', cat: 'food', pay: 'cash', memo: '', at: 5 });
    expect(save(s, st)).toBe(true);
    expect(mem.has(STORAGE_KEY)).toBe(true);
    expect(load(st)).toEqual(s);
    expect(load({ getItem: () => '{broken' }).books.length).toBe(1);
  });
  it('バックアップ: パスコードは含めず、復元できる。ほかの JSON は断る', () => {
    const s = migrate({});
    s.settings.lock = { salt: 'abc', hash: 'a'.repeat(64) };
    const b2: Book = { ...s.books[0], entries: [], id: 'family', name: '家族' };
    s.books.push(b2);
    s.books[0].entries.push({ id: 'z', date: '2026-12-01', amount: 100, kind: 'expense', cat: 'food', pay: 'cash', memo: 'x', at: 5 });
    const text = toBackup(s, '2026-12-01');
    expect(text).not.toContain('a'.repeat(64));
    const r = fromBackup(text);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.books).toBe(2);
      expect(r.entries).toBe(1);
      expect(r.store.books[1].name).toBe('家族');
      expect(r.store.settings.lock).toBeUndefined();
    }
    expect(fromBackup('not json').ok).toBe(false);
    expect(fromBackup('{"hello":1}').ok).toBe(false);
  });
});
