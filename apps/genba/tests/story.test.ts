import { describe, expect, it } from 'vitest';
import { rng } from '../src/sim/engine.ts';
import { BEATS, END_IDS, FLOW, NOTE_IDS, beatNow, choose, newStory, next, normalizeStory, type Story } from '../src/sim/story.ts';

function play(seed: number, pick: (s: Story) => number): Story {
  let s = newStory(seed);
  for (let i = 0; i < 300 && s.phase !== 'end'; i++) {
    s = s.phase === 'beat' ? choose(s, pick(s)) : next(s);
    expect(normalizeStory(JSON.parse(JSON.stringify(s)))).toEqual(s);
  }
  expect(s.phase).toBe('end');
  return s;
}
describe('1 年のストーリー', () => {
  it('お金の流れの合計が合う', () => {
    expect(FLOW[0].yen).toBe(FLOW.slice(1).reduce((a, x) => a + x.yen, 0));
  });
  it('どの選び方でも最後まで進み、すべての結末・裏側ノート・場面に届く', () => {
    const ends = new Set<string>();
    const notes = new Set<string>();
    const beats = new Set<string>();
    for (let n = 0; n < 900; n++) {
      const r = rng(n * 7 + 1);
      // 声をあげる人・流される人・ばらばらの人
      const bias = n % 3;
      const s = play(n, (x) => {
        const b = beatNow(x);
        beats.add(b.id);
        if (b.job) return r() < 0.8 ? b.job.answer : 0;
        if (bias === 0 && r() < 0.8) return 0;
        if (bias === 1 && b.mute && r() < 0.3) return -1;
        return Math.floor(r() * b.picks.length);
      });
      ends.add(s.end!);
      s.notes.forEach((x) => notes.add(x));
    }
    expect([...ends].sort()).toEqual([...END_IDS].sort());
    expect([...notes].sort()).toEqual([...NOTE_IDS].sort());
    expect([...beats].sort()).toEqual(BEATS.map((b) => b.id).sort());
  });
  it('経歴のうそは 7 か月目に返ってくる。正直に言えば返ってこない', () => {
    const seen = (lie: boolean) => {
      const ids: string[] = [];
      play(5, (s) => {
        const b = beatNow(s);
        ids.push(b.id);
        if (b.job) return b.job.answer;
        return lie && (b.id === 'keireki' || b.id === 'mendan') ? 1 : 0;
      });
      return ids.includes('bareru');
    };
    expect(seen(true)).toBe(true);
    expect(seen(false)).toBe(false);
  });
  it('流されつづけると倒れる。時間制限の場面には、言えなかったときの結果がある', () => {
    expect(play(2, (s) => (beatNow(s).job ? 0 : beatNow(s).picks.reduce((a, p, i, l) => ((p.hp ?? 0) < (l[a].hp ?? 0) ? i : a), 0))).end).toBe('down');
    for (const b of BEATS) if (b.rush && !b.job) expect(b.mute, b.id).toBeTruthy();
  });
  it('短い: 1 場面の文は 3 行まで、1 年で 40 場面以内', () => {
    for (const b of BEATS) expect(b.text.length).toBeLessThanOrEqual(3);
    let n = 0;
    play(9, (s) => (n++, beatNow(s).job?.answer ?? 0));
    expect(n).toBeLessThanOrEqual(40);
    expect(n).toBeGreaterThanOrEqual(28);
  });
});
