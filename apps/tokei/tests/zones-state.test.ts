import { describe, expect, it } from 'vitest';
import { MIN, SEC } from '../src/core/duration.ts';
import { PRESETS } from '../src/core/interval.ts';
import { DEFAULT_STATE, clockQuery, intervalQuery, makeTimer, parseQuery, presQuery, sanitizeState, timerQuery } from '../src/core/state.ts';
import { CITIES, chimeText, dayLabel, dayRelation, diffLabel, isDst, nextChime, offsetMinutes, zonedParts } from '../src/core/zones.ts';

describe('世界時計', () => {
  // 2026-12-01 12:00 UTC（日本時間 21:00）
  const t = Date.UTC(2026, 11, 1, 12, 0, 0);

  it('時差（夏時間を含む）', () => {
    expect(offsetMinutes('Asia/Tokyo', t)).toBe(540);
    expect(offsetMinutes('America/New_York', t)).toBe(-300);
    expect(offsetMinutes('America/New_York', Date.UTC(2026, 6, 1))).toBe(-240);
    expect(offsetMinutes('Asia/Kathmandu', t)).toBe(345);
    expect(offsetMinutes('Asia/Kolkata', t)).toBe(330);
    expect(offsetMinutes('Australia/Sydney', t)).toBe(660);
    expect(offsetMinutes('UTC', t)).toBe(0);
  });

  it('日付の違い', () => {
    const tokyo = zonedParts('Asia/Tokyo', Date.UTC(2026, 11, 1, 16, 0)); // 12/2 1:00
    const ny = zonedParts('America/New_York', Date.UTC(2026, 11, 1, 16, 0)); // 12/1 11:00
    const auckland = zonedParts('Pacific/Auckland', Date.UTC(2026, 11, 1, 16, 0)); // 12/2 5:00
    expect(tokyo).toMatchObject({ y: 2026, mo: 12, d: 2, h: 1, mi: 0 });
    expect(dayRelation(ny, tokyo)).toBe(-1);
    expect(dayRelation(auckland, tokyo)).toBe(0);
    expect(dayLabel(-1)).toBe('前日');
    expect(dayLabel(1)).toBe('翌日');
    expect(dayLabel(0)).toBe('同じ日');
    // 年をまたぐ
    const a = zonedParts('Asia/Tokyo', Date.UTC(2026, 11, 31, 20, 0));
    const b = zonedParts('America/Los_Angeles', Date.UTC(2026, 11, 31, 20, 0));
    expect(dayRelation(a, b)).toBe(1);
  });

  it('時差の表示', () => {
    expect(diffLabel(0)).toBe('時差なし');
    expect(diffLabel(-14 * 60)).toBe('−14時間');
    expect(diffLabel(-195)).toBe('−3時間15分');
    expect(diffLabel(60)).toBe('+1時間');
  });

  it('夏時間中か', () => {
    expect(isDst('America/New_York', Date.UTC(2026, 6, 1))).toBe(true);
    expect(isDst('America/New_York', t)).toBe(false);
    expect(isDst('Australia/Sydney', t)).toBe(true);
    expect(isDst('Asia/Tokyo', t)).toBe(false);
  });

  it('都市の一覧はすべて有効なタイムゾーンで、id が重ならない', () => {
    expect(new Set(CITIES.map((c) => c.id)).size).toBe(CITIES.length);
    for (const c of CITIES) expect(() => zonedParts(c.tz, t)).not.toThrow();
  });
});

describe('時報', () => {
  it('次の区切り（端末の時計で）', () => {
    const now = Date.UTC(2026, 11, 1, 6, 7, 30); // 日本 15:07:30
    expect(nextChime(now, 60, 'Asia/Tokyo')).toBe(Date.UTC(2026, 11, 1, 7, 0, 0));
    expect(nextChime(now, 30, 'Asia/Tokyo')).toBe(Date.UTC(2026, 11, 1, 6, 30, 0));
    expect(nextChime(now, 5, 'Asia/Tokyo')).toBe(Date.UTC(2026, 11, 1, 6, 10, 0));
    expect(nextChime(Date.UTC(2026, 11, 1, 6, 10, 0), 5, 'Asia/Tokyo')).toBe(Date.UTC(2026, 11, 1, 6, 15, 0));
    // 30 分ずれの地域でも、その土地の正時
    const n2 = Date.UTC(2026, 11, 1, 6, 7, 0); // インド 11:37
    expect(zonedParts('Asia/Kolkata', nextChime(n2, 60, 'Asia/Kolkata'))).toMatchObject({ h: 12, mi: 0, s: 0 });
  });
  it('読み上げ文', () => {
    expect(chimeText(zonedParts('Asia/Tokyo', Date.UTC(2026, 11, 1, 6, 30)))).toBe('午後3時30分をお知らせします');
    expect(chimeText(zonedParts('Asia/Tokyo', Date.UTC(2026, 11, 1, 3, 0)))).toBe('午後0時ちょうどをお知らせします');
    expect(chimeText(zonedParts('Asia/Tokyo', Date.UTC(2026, 11, 1, 0, 0)))).toBe('午前9時ちょうどをお知らせします');
  });
});

describe('共有 URL', () => {
  it('?t=3m の短い形', () => {
    expect(parseQuery('?t=3m')).toEqual({ view: 'timer', dur: 3 * MIN, name: undefined, until: undefined, sound: undefined });
    expect(parseQuery('t=1h30m&n=%E3%82%AB%E3%83%AC%E3%83%BC&s=bell')).toMatchObject({ view: 'timer', dur: 90 * MIN, name: 'カレー', sound: 'bell' });
    expect(parseQuery('?t=3分')).toMatchObject({ dur: 3 * MIN });
    expect(parseQuery('?t=abc')).toMatchObject({ view: 'timer', dur: undefined });
    expect(parseQuery('?at=15:00')).toMatchObject({ view: 'timer', until: '15:00' });
    expect(parseQuery('?utm_source=x')).toBeNull();
    expect(parseQuery('')).toBeNull();
  });

  it('タイマー: 書いて読むと同じ', () => {
    const t = makeTimer(90 * SEC, { name: 'カップ麺 & 卵', sound: 'chime' });
    const q = timerQuery(t);
    expect(q).toBe('?t=1m30s&n=%E3%82%AB%E3%83%83%E3%83%97%E9%BA%BA%20%26%20%E5%8D%B5&s=chime');
    expect(parseQuery(q)).toMatchObject({ dur: 90 * SEC, name: 'カップ麺 & 卵', sound: 'chime' });
    expect(timerQuery(makeTimer(3 * MIN))).toBe('?t=3m');
  });

  it('インターバル・ポモドーロ', () => {
    expect(intervalQuery({ plan: PRESETS.tabata.plan, preset: 'tabata' })).toBe('?v=iv&preset=tabata');
    expect(intervalQuery({ plan: PRESETS.pomodoro.plan, preset: 'pomodoro' })).toBe('?v=pomo');
    expect(parseQuery('?v=pomo')).toEqual({ view: 'interval', preset: 'pomodoro' });
    const plan = { ...PRESETS.tabata.plan, work: 40 * SEC, rest: 20 * SEC, rounds: 6 };
    const q = intervalQuery({ plan, preset: 'custom' });
    expect(q).toBe('?v=iv&w=40s&r=20s&x=6&p=10s');
    expect(parseQuery(q)).toEqual({ view: 'interval', plan });
    expect(parseQuery('?v=iv&w=30s&r=0&x=5&p=0')).toMatchObject({ plan: { work: 30 * SEC, rest: 0, rounds: 5, prep: 0 } });
  });

  it('プレゼン・時計', () => {
    const q = presQuery({ dur: 15 * MIN, yellow: 5 * MIN, red: MIN, scheme: 'board' });
    expect(q).toBe('?v=pres&t=15m&y=5m&rd=1m&s=board');
    expect(parseQuery(q)).toEqual({ view: 'present', dur: 15 * MIN, yellow: 5 * MIN, red: MIN, scheme: 'board' });
    expect(parseQuery('?v=pres&y=0')).toMatchObject({ yellow: 0 });
    expect(clockQuery({ cities: ['newyork', 'london'], chime: 30 })).toBe('?v=world&c=newyork,london&j=30');
    expect(parseQuery('?v=world&c=newyork,xxx,london&j=30')).toEqual({ view: 'clock', section: 'world', cities: ['newyork', 'london'], chime: 30 });
    expect(parseQuery('?v=jihou&j=7')).toMatchObject({ section: 'jihou', chime: undefined });
    expect(parseQuery('?v=sw')).toEqual({ view: 'stopwatch' });
  });
});

describe('保存した状態の修復', () => {
  it('壊れた値は既定へ', () => {
    expect(sanitizeState(null)).toEqual(DEFAULT_STATE);
    expect(sanitizeState('x')).toEqual(DEFAULT_STATE);
    const s = sanitizeState({
      view: 'nope',
      timers: [{ id: 'a', dur: 60000, run: { acc: -5, at: 'x' }, sound: 'zzz' }, { id: 'b', dur: 10 }, 5],
      clock: { cities: ['tokyo', 'mars'], chime: 7 },
      pres: { dur: -1, scheme: 'neon' },
      favs: [{ id: 'f', dur: 1e15 }, { id: 'g', dur: 60000, name: 'お茶' }],
    });
    expect(s.view).toBe('timer');
    expect(s.timers).toEqual([{ id: 'a', name: '1分タイマー', dur: 60000, run: { acc: 0, at: null }, sound: 'beep' }]);
    expect(s.clock).toEqual({ cities: ['tokyo'], chime: 0, chimeSound: true });
    expect(s.pres.dur).toBe(SEC);
    expect(s.pres.scheme).toBe('standard');
    expect(s.favs.map((f) => f.name)).toEqual(['お茶']);
  });
});
