import { describe, expect, it } from 'vitest';
import { BADGES, RANKS, accuracy, addDays, clock, earnedBadges, goalProgress, kpm, rankOf, score, streak, weakKeys, wpm, type RecordItem } from '../src/lib/stats.ts';
import { Session } from '../src/lib/session.ts';
import { ALL_COURSES, PRACTICE, TEXTS, buildItems, courseById, drillLine, parseCustom, testCourse } from '../src/lib/courses.ts';
import { Matcher } from '../src/lib/romaji.ts';

describe('WPM・KPM・正確さ', () => {
  it('KPM は 1 分あたりの正しい打鍵数', () => {
    expect(kpm(300, 60000)).toBe(300);
    expect(kpm(300, 180000)).toBe(100);
    expect(kpm(100, 30000)).toBe(200);
    expect(kpm(7, 6000)).toBe(70);
    expect(kpm(0, 60000)).toBe(0);
    expect(kpm(10, 0)).toBe(0);
  });
  it('WPM は 5 打鍵を 1 語として 1 分あたり', () => {
    expect(wpm(300, 60000)).toBe(60);
    expect(wpm(250, 60000)).toBe(50);
    expect(wpm(100, 30000)).toBe(40);
    expect(wpm(0, 1000)).toBe(0);
  });
  it('正確さは 正しい ÷（正しい + ミス）。小数 1 桁', () => {
    expect(accuracy(95, 5)).toBe(95);
    expect(accuracy(2, 1)).toBe(66.7);
    expect(accuracy(10, 0)).toBe(100);
    expect(accuracy(0, 0)).toBe(0);
  });
  it('スコアは KPM × 正確さ²', () => {
    expect(score(200, 100)).toBe(200);
    expect(score(200, 90)).toBe(162);
    expect(score(0, 100)).toBe(0);
  });
  it('時間の表示', () => {
    expect(clock(60000)).toBe('1:00');
    expect(clock(65000)).toBe('1:05');
    expect(clock(1)).toBe('0:01');
    expect(clock(-5)).toBe('0:00');
  });
});

describe('段位', () => {
  it('スコアに応じて 10 段階。初心者〜達人', () => {
    expect(RANKS.length).toBe(10);
    expect(rankOf(0)).toMatchObject({ lv: 1, name: 'たまご', group: '初心者', next: 40 });
    expect(rankOf(39).lv).toBe(1);
    expect(rankOf(40)).toMatchObject({ lv: 2, name: 'ひよこ' });
    expect(rankOf(160)).toMatchObject({ lv: 5, group: '中級' });
    expect(rankOf(299)).toMatchObject({ lv: 7, group: '上級' });
    expect(rankOf(430)).toMatchObject({ lv: 10, group: '達人', next: null });
    expect(rankOf(9999).lv).toBe(10);
  });
  it('段位の境目は小さい順', () => {
    for (let i = 1; i < RANKS.length; i++) expect(RANKS[i].min).toBeGreaterThan(RANKS[i - 1].min);
    expect(new Set(RANKS.map((r) => r.group))).toEqual(new Set(['初心者', '初級', '中級', '上級', '達人']));
  });
});

describe('連続練習日数', () => {
  it('日付の足し引き（月・年をまたぐ）', () => {
    expect(addDays('2026-12-01', -1)).toBe('2026-11-30');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
  });
  it('今日まで続いた日数', () => {
    expect(streak(['2026-11-29', '2026-11-30', '2026-12-01'], '2026-12-01')).toEqual({ current: 3, best: 3, today: true });
  });
  it('今日まだでも、昨日まで続いていれば途切れない', () => {
    expect(streak(['2026-11-29', '2026-11-30'], '2026-12-01')).toEqual({ current: 2, best: 2, today: false });
  });
  it('おとといで止まっていたら 0。最長は残る', () => {
    expect(streak(['2026-11-20', '2026-11-21', '2026-11-22', '2026-11-29'], '2026-12-01')).toEqual({ current: 0, best: 3, today: false });
  });
  it('空・重複・未来の日付・壊れた値', () => {
    expect(streak([], '2026-12-01')).toEqual({ current: 0, best: 0, today: false });
    expect(streak(['2026-12-01', '2026-12-01', 'x', '2026-12-05'], '2026-12-01')).toEqual({ current: 1, best: 1, today: true });
  });
  it('月をまたいで数える', () => {
    const days = Array.from({ length: 40 }, (_, i) => addDays('2026-12-01', -i));
    expect(streak(days, '2026-12-01').current).toBe(40);
  });
});

describe('今日の目標・苦手キー・バッジ', () => {
  it('今日の目標の進み具合', () => {
    expect(goalProgress(0, 5)).toEqual({ min: 0, pct: 0, done: false });
    expect(goalProgress(150000, 5)).toEqual({ min: 2, pct: 50, done: false });
    expect(goalProgress(600000, 5)).toEqual({ min: 10, pct: 100, done: true });
  });
  it('苦手キーはミスの割合が高い順（試行が少ないキー・スペースは除く）', () => {
    const w = weakKeys({ a: [90, 10], s: [5, 5], d: [1, 2], ' ': [0, 9], f: [100, 0] });
    expect(w.map((x) => x.key)).toEqual(['s', 'a']);
    expect(w[0].rate).toBe(0.5);
  });
  it('バッジの判定', () => {
    const r = (o: Partial<RecordItem>): RecordItem => ({ at: new Date('2026-12-01T12:00:00').getTime(), mode: 'test', course: 'test-60-ja', label: '', ms: 60000, correct: 100, miss: 1, kpm: 100, wpm: 20, acc: 99, score: 98, ...o });
    expect(earnedBadges({ history: [], streakBest: 0, totalKeys: 0 })).toEqual([]);
    const ids = earnedBadges({
      history: [r({}), r({ kpm: 260, miss: 0, correct: 260 }), r({ mode: 'english', course: 'en-words' }), r({ mode: 'practice', course: 'home', at: new Date('2026-12-01T06:30:00').getTime() })],
      streakBest: 7,
      totalKeys: 12000,
    });
    expect(ids).toEqual(expect.arrayContaining(['first', 'streak3', 'streak7', 'nomiss', 'k150', 'k250', 'keys10k', 'home', 'eigo', 'morning']));
    expect(ids).not.toContain('k350');
    expect(ids).not.toContain('allmodes');
    expect(new Set(BADGES.map((b) => b.id)).size).toBe(BADGES.length);
  });
});

describe('コースとお題', () => {
  const seq = (...xs: number[]) => {
    let i = 0;
    return () => xs[i++ % xs.length];
  };
  it('すべてのコースでお題ができ、どれもガイドどおりに打てる', () => {
    for (const c of ALL_COURSES) {
      const items = buildItems(c, { weak: ['q', 'p'] });
      expect(items.length, c.id).toBeGreaterThan(0);
      for (const it of items) {
        const m = new Matcher(it.reading, { caseSensitive: !it.kana });
        expect(m.unsupported, `${c.id}: ${it.reading}`).toEqual([]);
        for (const k of m.guide().rest) expect(m.input(k)).not.toBe('miss');
        expect(m.done).toBe(true);
      }
    }
  });
  it('練習の行は 3〜5 文字のかたまりが 4 つ', () => {
    const line = drillLine('asdf', seq(0, 0.5, 0.99, 0.2));
    const parts = line.split(' ');
    expect(parts.length).toBe(4);
    for (const p of parts) {
      expect(p.length).toBeGreaterThanOrEqual(3);
      expect(p.length).toBeLessThanOrEqual(5);
      expect(p).toMatch(/^[asdf]+$/);
    }
  });
  it('苦手キー集中は、苦手なキーを含む', () => {
    const items = buildItems(courseById('weak')!, { weak: ['q', 'z'] });
    const all = items.map((i) => i.text).join('');
    expect(all).toMatch(/q/);
    expect(all).toMatch(/z/);
  });
  it('ホームポジションは fj から始める', () => {
    const items = buildItems(courseById('home')!);
    expect(items[0].text).toMatch(/^[fj ]+$/);
  });
  it('コースの数', () => {
    expect(PRACTICE.length).toBe(8);
    expect(TEXTS.length).toBe(8);
    expect(testCourse(180, 'en')).toMatchObject({ id: 'test-180-en', limit: { sec: 180 } });
  });
  it('自分の文章: かな・英数字はそのまま、漢字は「表示｜よみ」で', () => {
    const r = parseCustom('こんにちは\n\nHello world\n漢字だけ\n今日は晴れ｜きょうははれ\n');
    expect(r.items).toEqual([
      { text: 'こんにちは', reading: 'こんにちは', kana: true },
      { text: 'Hello world', reading: 'Hello world', kana: false },
      { text: '今日は晴れ', reading: 'きょうははれ', kana: true },
    ]);
    expect(r.skipped).toEqual(['漢字だけ']);
  });
});

describe('セッション（1 回の練習）', () => {
  const c = { id: 't', mode: 'text' as const, label: 'テスト', desc: '', limit: { count: 2 }, keyboard: 'main' as const };
  it('回数制: 2 行を打ち終えたら終わり。ミスは数えるが進まない', () => {
    const s = new Session(c, [{ text: 'か', reading: 'か', kana: true }, { text: 'さ', reading: 'さ', kana: true }]);
    let t = 1000;
    expect(s.key('k', t)).toBe('ok');
    expect(s.key('x', (t += 100))).toBe('miss');
    expect(s.key('a', (t += 100))).toBe('line');
    expect(s.key('s', (t += 100))).toBe('ok');
    expect(s.key('a', (t += 100))).toBe('finish');
    const r = s.result(t + 5000);
    expect(r).toMatchObject({ correct: 4, miss: 1, ms: 400, lines: 2, acc: 80 });
    expect(r.kpm).toBe(600);
    expect(r.keyStats.a).toEqual([2, 1]);
    expect(r.missKeys).toEqual([{ key: 'a', n: 1 }]);
  });
  it('時間制: 最初の打鍵から計り、時間で終わる。お題が尽きたらもう一周', () => {
    const s = new Session(testCourse(60, 'ja'), [{ text: 'あ', reading: 'あ', kana: true }]);
    expect(s.key(' ', 0)).toBe('ignored');
    expect(s.started).toBe(true);
    for (let i = 0; i < 10; i++) expect(s.key('a', 1000 + i)).toBe('line');
    expect(s.remaining(30000)).toBe(30000);
    expect(s.tick(59999)).toBe(false);
    expect(s.tick(60000)).toBe(true);
    expect(s.key('a', 60001)).toBe('ignored');
    const r = s.result(70000);
    expect(r.ms).toBe(60000);
    expect(r.kpm).toBe(10);
    expect(r.wpm).toBe(2);
  });
  it('自分の打ち方を覚える', () => {
    const s = new Session(c, [{ text: 'し', reading: 'し', kana: true }, { text: 'し', reading: 'し', kana: true }]);
    for (const k of 'shi') s.key(k, 1);
    expect(s.learned).toEqual({ し: 'shi' });
    expect(s.m.guide().rest).toBe('shi');
  });
});

import { fingerText, findKey } from '../src/lib/keyboard.ts';
import { lineUrl, shareText, xIntentUrl } from '../src/lib/share.ts';

describe('キーと指', () => {
  it('ホームポジションの指', () => {
    expect(fingerText('f', 'jis')).toBe('左手の人さし指で F');
    expect(fingerText('j', 'jis')).toBe('右手の人さし指で J');
    expect(fingerText('a', 'us')).toBe('左手の小指で A');
    expect(fingerText(' ', 'jis')).toBe('親指で スペース');
  });
  it('Shift は反対の手の小指', () => {
    expect(fingerText('A', 'jis')).toBe('右手の小指で Shift を押しながら、左手の小指で A');
    expect(findKey('(', 'jis')?.key.base).toBe('8');
    expect(findKey('(', 'us')?.key.base).toBe('9');
    expect(findKey('"', 'jis')).toMatchObject({ shift: true, key: { base: '2' } });
    expect(findKey(':', 'jis')).toMatchObject({ shift: false });
    expect(findKey(':', 'us')).toMatchObject({ shift: true });
  });
});

describe('共有', () => {
  it('X に貼る文面と URL', () => {
    const t = shareText({ label: '1 分測定（日本語）', kpm: 212.4, wpm: 42.5, acc: 97.1, score: 200 });
    expect(t).toContain('KPM 212');
    expect(t).toContain('正確さ 97.1%');
    expect(t).toContain('Lv.6「かもめ」');
    expect(xIntentUrl(t, 'https://example.com/a/')).toMatch(/^https:\/\/x\.com\/intent\/post\?text=.+&url=https%3A%2F%2Fexample\.com%2Fa%2F$/);
    expect(lineUrl('あ')).toBe('https://line.me/R/share?text=%E3%81%82');
  });
});
