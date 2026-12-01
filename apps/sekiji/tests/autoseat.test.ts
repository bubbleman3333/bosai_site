import { describe, expect, it } from 'vitest';
import { autoSeat, capacityReport, compactTable, findIssues, placeGuest, unseat, type AutoOptions } from '../src/lib/autoseat.ts';
import { buildLayout, capacity, emptySeats, fitSeats, seatOf } from '../src/lib/venue.ts';
import { mulberry32 } from '../src/lib/rng.ts';
import { sampleEvent } from '../src/lib/store.ts';
import type { Guest, Seats, Side, Venue } from '../src/lib/types.ts';

const venue = (p: Partial<Venue> = {}): Venue => ({ shape: 'round', tables: 8, perTable: 8, cols: 0, takasago: true, naming: 'alpha', customNames: [], ...p });
const opts = (seed: number, p: Partial<AutoOptions> = {}): AutoOptions => ({ group: true, sides: true, byRank: true, avoid: true, keepPinned: true, seed, ...p });

let n = 0;
const guest = (p: Partial<Guest>): Guest => ({
  id: `g${++n}`,
  name: `招待客${n}`,
  yomi: '',
  side: 'none',
  group: '',
  title: '',
  honor: '様',
  rsvp: 'yes',
  rank: 6,
  age: 'adult',
  allergy: '',
  gift: '',
  note: '',
  avoid: [],
  ...p,
});

/** グループの大きさ 1〜maxGroup の、架空の招待客（新郎側・新婦側に分ける） */
function scenario(seed: number, total: number, maxGroup: number): Guest[] {
  const r = mulberry32(seed * 7919);
  const out: Guest[] = [];
  let gi = 0;
  for (const side of ['groom', 'bride'] as Side[]) {
    let left = total / 2;
    while (left > 0) {
      const size = Math.min(left, 1 + Math.floor(r() * maxGroup));
      const rank = 1 + Math.floor(r() * 9);
      gi++;
      for (let k = 0; k < size; k++) out.push(guest({ side, group: `G${gi}`, rank }));
      left -= size;
    }
  }
  return out;
}

const tableOf = (seats: Seats, id: string) => seatOf(seats, id)?.t ?? -1;
const allSeated = (seats: Seats) => seats.flat().filter(Boolean);

describe('自動配置', () => {
  it('同じシードなら同じ結果・違うシードなら（たいてい）違う結果', () => {
    const gs = scenario(3, 40, 4);
    const v = venue();
    const a = autoSeat(gs, v, emptySeats(v), opts(42));
    const b = autoSeat(gs, v, emptySeats(v), opts(42));
    expect(b.seats).toEqual(a.seats);
    const diffs = [1, 2, 3, 4, 5].filter((s) => JSON.stringify(autoSeat(gs, v, emptySeats(v), opts(s, { byRank: false })).seats) !== JSON.stringify(a.seats));
    expect(diffs.length).toBeGreaterThan(0);
  });

  it('200 のシードで: 全員が座る・同じ人が 2 席にいない・席の数を超えない', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const gs = scenario(seed, 40, 5);
      const v = venue();
      const r = autoSeat(gs, v, emptySeats(v), opts(seed));
      const seated = allSeated(r.seats);
      expect(new Set(seated).size).toBe(seated.length);
      expect(seated.length).toBe(40);
      expect(r.unplaced).toEqual([]);
      expect(r.seats.length).toBe(8);
      r.seats.forEach((row) => expect(row.length).toBe(8));
    }
  });

  it('グループ（卓の半分以下）は分かれない（席数に十分な余裕があるとき・200 シード）', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const gs = scenario(seed, 32, 4); // 64 席に 32 人（1 卓 8 人・グループ 4 人まで）
      const v = venue();
      const r = autoSeat(gs, v, emptySeats(v), opts(seed));
      const byGroup = new Map<string, Set<number>>();
      for (const g of gs) {
        const s = byGroup.get(g.group) ?? new Set<number>();
        s.add(tableOf(r.seats, g.id));
        byGroup.set(g.group, s);
      }
      for (const [grp, tables] of byGroup) expect(tables.size, `seed ${seed} ${grp}`).toBe(1);
    }
  });

  it('新郎側は左（または真ん中）、新婦側は右（または真ん中）の卓（200 シード）', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const gs = scenario(seed, 36, 4);
      const v = venue({ tables: 9, perTable: 6 }); // 3 列（左・真ん中・右）
      const layout = buildLayout(v);
      const r = autoSeat(gs, v, emptySeats(v), opts(seed));
      for (const g of gs) {
        const t = layout.tables[tableOf(r.seats, g.id)];
        expect(t.side === 'none' || t.side === g.side, `seed ${seed}`).toBe(true);
      }
      expect(r.warnings).toEqual([]);
    }
  });

  it('一緒にしない組み合わせは同じ卓にならない（同じグループの中でも・200 シード）', () => {
    for (let seed = 1; seed <= 200; seed++) {
      const gs = scenario(seed, 40, 5);
      const r0 = mulberry32(seed);
      // 同じ側のランダムな 6 組
      for (let k = 0; k < 6; k++) {
        const a = gs[Math.floor(r0() * gs.length)];
        const same = gs.filter((g) => g.side === a.side && g.id !== a.id);
        const b = same[Math.floor(r0() * same.length)];
        a.avoid.push(b.id);
      }
      const v = venue();
      const r = autoSeat(gs, v, emptySeats(v), opts(seed));
      for (const a of gs) for (const bid of a.avoid) expect(tableOf(r.seats, a.id), `seed ${seed}`).not.toBe(tableOf(r.seats, bid));
      expect(findIssues(gs, r.seats, buildLayout(v), true).filter((i) => i.kind === 'avoid')).toEqual([]);
    }
  });

  it('固定した人は同じ席のまま、ほかの人は空いた席に（100 シード）', () => {
    for (let seed = 1; seed <= 100; seed++) {
      const gs = scenario(seed, 40, 4);
      const v = venue();
      const first = autoSeat(gs, v, emptySeats(v), opts(seed)).seats;
      const pinned = gs.filter((_, i) => i % 7 === 0);
      for (const g of pinned) g.pinned = true;
      const again = autoSeat(gs, v, first, opts(seed + 1000));
      for (const g of pinned) expect(seatOf(again.seats, g.id)).toEqual(seatOf(first, g.id));
      expect(allSeated(again.seats).length).toBe(40);
      for (const g of pinned) g.pinned = false;
    }
  });

  it('上座から格の順: 格 1 のグループがいちばん上座の卓、卓の中では格の高い人が上座の席', () => {
    const v = venue({ tables: 4, perTable: 6, takasago: true });
    const layout = buildLayout(v);
    const gs = [
      guest({ side: 'none', group: '友人', rank: 7 }),
      guest({ side: 'none', group: '友人', rank: 7 }),
      guest({ side: 'none', group: '主賓', rank: 1 }),
      guest({ side: 'none', group: '主賓', rank: 2 }),
      guest({ side: 'none', group: '家族', rank: 9 }),
    ];
    for (let seed = 1; seed <= 50; seed++) {
      const r = autoSeat(gs, v, emptySeats(v), opts(seed, { sides: false }));
      const top = layout.tables.find((t) => t.rank === 0)!;
      const vip = seatOf(r.seats, gs[2].id)!;
      expect(vip.t).toBe(top.index);
      // 格 1 の人がその卓のいちばん上座の席
      expect(layout.tables[vip.t].seats[vip.s].rank).toBe(0);
      const s2 = seatOf(r.seats, gs[3].id)!;
      expect(layout.tables[s2.t].seats[s2.s].rank).toBe(1);
      // 家族は上座の卓に来ない
      expect(layout.tables[tableOf(r.seats, gs[4].id)].rank).toBeGreaterThan(0);
    }
  });

  it('見本の披露宴: 各側で、格の低いグループ（家族）は格の高いグループ（職場）より上座の卓に来ない（50 シード）', () => {
    const e = sampleEvent();
    const layout = buildLayout(e.venue);
    for (let seed = 1; seed <= 50; seed++) {
      const r = autoSeat(e.guests, e.venue, emptySeats(e.venue), opts(seed));
      for (const side of ['groom', 'bride'] as Side[]) {
        const rankOf = (grp: string) => e.guests.filter((g) => g.rsvp !== 'no' && g.side === side && g.group === grp).map((g) => layout.tables[tableOf(r.seats, g.id)].rank);
        expect(Math.min(...rankOf('家族'))).toBeGreaterThanOrEqual(Math.max(...rankOf('職場')));
        expect(Math.min(...rankOf('家族'))).toBeGreaterThanOrEqual(Math.max(...rankOf('友人')));
      }
    }
  });

  it('席が足りないときは座れなかった人と注意を返す・欠席者は座らせない', () => {
    const v = venue({ tables: 2, perTable: 4 });
    const gs = Array.from({ length: 10 }, () => guest({}));
    gs.push(guest({ rsvp: 'no' }));
    const r = autoSeat(gs, v, emptySeats(v), opts(1));
    expect(allSeated(r.seats).length).toBe(8);
    expect(r.unplaced.length).toBe(2);
    expect(r.warnings[0]).toContain('2 席足りません');
    expect(allSeated(r.seats)).not.toContain(gs[10].id);
  });
});

describe('テーブル数と定員', () => {
  it('過不足と必要な卓の数', () => {
    const gs = Array.from({ length: 45 }, (_, i) => guest({ rsvp: i < 3 ? 'no' : 'yes', age: i === 5 ? 'child' : 'adult' }));
    const r = capacityReport(gs, venue({ tables: 6, perTable: 8 }));
    expect(r).toEqual({ attending: 42, seats: 48, diff: 6, tablesNeeded: 6, children: 1, infants: 0 });
    const r2 = capacityReport(gs, venue({ tables: 4, perTable: 8 }));
    expect(r2.diff).toBe(-10);
    expect(r2.tablesNeeded).toBe(6);
  });

  it('会場の数値を範囲に収める・席の配列を合わせる', () => {
    expect(capacity(venue({ tables: 99, perTable: 99 }))).toBe(30 * 12);
    expect(capacity(venue({ shape: 'meeting', tables: 5, perTable: 20 }))).toBe(20);
    const s: Seats = [['a', 'b', 'c'], ['d']];
    const f = fitSeats(s, venue({ tables: 1, perTable: 2 }));
    expect(f.seats).toEqual([['a', 'b']]);
    expect(f.removed.sort()).toEqual(['c', 'd']);
  });
});

describe('手直し', () => {
  it('席に置く（入れ替え）・外す・卓の中を詰める', () => {
    const v = venue({ tables: 2, perTable: 3 });
    let s = emptySeats(v);
    s = placeGuest(s, 'a', 0, 0);
    s = placeGuest(s, 'b', 0, 1);
    s = placeGuest(s, 'a', 0, 1); // 入れ替え
    expect(s[0].slice(0, 2)).toEqual(['b', 'a']);
    s = placeGuest(s, 'c', 0, 0); // b は未着席へ
    expect(s.flat().filter(Boolean).sort()).toEqual(['a', 'c']);
    s = unseat(s, 'a');
    expect(s.flat().filter(Boolean)).toEqual(['c']);
    const layout = buildLayout(v);
    const byId = new Map([guest({ id: 'x', rank: 9 }), guest({ id: 'y', rank: 1 })].map((g) => [g.id, g]));
    let t: Seats = [['', 'x', 'y'], ['', '', '']];
    t = compactTable(t, layout, 0, byId);
    const first = layout.tables[0].seats.findIndex((p) => p.rank === 0);
    expect(t[0][first]).toBe('y');
  });
});
