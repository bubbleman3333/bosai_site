/**
 * 席の自動配置（シード付き）。
 * - グループをまとめる: 同じグループ（同じ側）の人を同じ卓に。卓に入りきらないときだけ分ける
 * - 新郎側・新婦側を分ける: 左の卓に新郎側、右の卓に新婦側（真ん中の列はどちらでも）
 * - 上座から格の順: 格（1 が上）の高いグループから上座の卓・席へ
 * - 一緒にしない組み合わせ: 同じ卓に座らせない
 * - 固定した人はそのまま（席を動かさない）
 * 同じシード・同じ入力なら、いつも同じ結果になる。
 */
import { mulberry32, shuffle } from './rng.ts';
import { buildLayout, fitSeats, normalizeVenue, type Layout } from './venue.ts';
import type { Guest, Seats, Side, Venue } from './types.ts';

export type AutoOptions = {
  group: boolean;
  sides: boolean;
  byRank: boolean;
  avoid: boolean;
  keepPinned: boolean;
  seed: number;
};

export const DEFAULT_AUTO: Omit<AutoOptions, 'seed'> = { group: true, sides: true, byRank: true, avoid: true, keepPinned: true };

export type AutoResult = {
  seats: Seats;
  /** 席が足りずに座れなかった人 */
  unplaced: string[];
  warnings: string[];
};

export const attending = (guests: Guest[]) => guests.filter((g) => g.rsvp !== 'no');

/** 2 人が「一緒にしない」組み合わせか（どちらか一方に登録があればよい） */
export function avoids(a: Guest, b: Guest): boolean {
  return a.id !== b.id && (a.avoid.includes(b.id) || b.avoid.includes(a.id));
}

export function autoSeat(guests: Guest[], venue0: Venue, current: Seats, opt: AutoOptions): AutoResult {
  const venue = normalizeVenue(venue0);
  const layout = buildLayout(venue);
  const byId = new Map(guests.map((g) => [g.id, g]));
  const rnd = mulberry32(opt.seed);
  const warnings: string[] = [];
  const seats: Seats = fitSeats([], venue).seats;
  const members: string[][] = layout.tables.map(() => []);

  // 1. 固定した人を残す
  const placed = new Set<string>();
  if (opt.keepPinned) {
    const cur = fitSeats(current, venue).seats;
    cur.forEach((row, t) =>
      row.forEach((id, s) => {
        const g = byId.get(id);
        if (g && g.pinned && g.rsvp !== 'no') {
          seats[t][s] = id;
          members[t].push(id);
          placed.add(id);
        }
      }),
    );
  }

  const pool = shuffle(
    attending(guests).filter((g) => !placed.has(g.id)),
    rnd,
  );
  const free = (t: number) => venue.perTable - members[t].length;
  const conflictAt = (g: Guest, t: number) => opt.avoid && members[t].some((id) => avoids(g, byId.get(id)!));
  const sideOk = (g: Guest, t: number) => !opt.sides || g.side === 'none' || layout.tables[t].side === 'none' || layout.tables[t].side === g.side;

  // 2. まとまり（クラスター）を作る
  const clusters = new Map<string, Guest[]>();
  for (const g of pool) {
    const key = opt.group && g.group.trim() ? `${opt.sides ? g.side : ''}|${g.group.trim()}` : `#${g.id}`;
    const c = clusters.get(key);
    if (c) c.push(g);
    else clusters.set(key, [g]);
  }
  const list = [...clusters.values()];
  // shuffle 済みの並びを同点のときの順番にする（安定ソート）
  if (opt.byRank) {
    for (const c of list) c.sort((a, b) => a.rank - b.rank);
    list.sort((a, b) => a[0].rank - b[0].rank);
  }

  // 3. 卓の上座の順番
  const tableOrder = layout.tables.map((t) => t.index).sort((a, b) => layout.tables[a].rank - layout.tables[b].rank);
  const unplaced: string[] = [];
  let sideMiss = 0;
  let avoidMiss = 0;

  const put = (g: Guest, t: number) => members[t].push(g.id);
  const pos = new Map(tableOrder.map((t, i) => [t, i]));

  // 4. 側ごとの卓の列。真ん中の列の卓は、席が足りない側へ順に回す
  const seq = new Map<string, number[]>();
  const queues = new Map<string, Guest[][]>();
  const keyOf = (g: Guest) => (!opt.sides ? 'all' : g.side);
  for (const c of list) {
    const k = keyOf(c[0]);
    queues.set(k, [...(queues.get(k) ?? []), c]);
  }
  if (opt.sides) {
    const need = (s: Side) => (queues.get(s) ?? []).reduce((n, c) => n + c.length, 0);
    const own = (s: Side) => tableOrder.filter((t) => layout.tables[t].side === s);
    const lists: Record<'groom' | 'bride', number[]> = { groom: own('groom'), bride: own('bride') };
    const left = { groom: need('groom') - lists.groom.reduce((n, t) => n + free(t), 0), bride: need('bride') - lists.bride.reduce((n, t) => n + free(t), 0) };
    let turn = 0;
    for (const t of tableOrder.filter((x) => layout.tables[x].side === 'none')) {
      const s: 'groom' | 'bride' = left.groom > left.bride ? 'groom' : left.bride > left.groom ? 'bride' : turn++ % 2 === 0 ? 'groom' : 'bride';
      lists[s].push(t);
      left[s] -= free(t);
    }
    seq.set('groom', lists.groom.sort((x, y) => pos.get(x)! - pos.get(y)!));
    seq.set('bride', lists.bride.sort((x, y) => pos.get(x)! - pos.get(y)!));
    seq.set('none', tableOrder);
  } else seq.set('all', tableOrder);

  /**
   * 卓の列に、まとまりを上座から順に詰める。
   * まとまりが今の卓に入りきらないとき、余った席を空けても全員が座れる（余裕がある）なら次の卓から始める。
   * 残りのまとまりの数が残りの卓の数以下なら、まとまりごとに卓を分ける。
   */
  const fill = (queue: Guest[][], tables: number[]): Guest[] => {
    let slack = tables.reduce((n, t) => n + free(t), 0) - queue.reduce((n, c) => n + c.length, 0);
    let ti = 0;
    const over: Guest[] = [];
    const advance = () => {
      while (ti < tables.length && free(tables[ti]) === 0) ti++;
    };
    queue.forEach((c, ci) => {
      advance();
      if (ti < tables.length - 1) {
        const t = tables[ti];
        const r = free(t);
        const used = members[t].length > 0;
        const tooBig = c.length > r && c.length <= venue.perTable;
        const spread = queue.length - ci <= tables.length - ti - 1;
        if (used && r <= slack && (tooBig || spread)) {
          slack -= r;
          ti++;
        }
      }
      for (const g of c) {
        advance();
        const t = tables.slice(ti).find((x) => free(x) > 0 && !conflictAt(g, x));
        if (t === undefined) over.push(g);
        else put(g, t);
      }
    });
    return over;
  };

  const overflow: Guest[] = [];
  for (const k of opt.sides ? ['groom', 'bride', 'none'] : ['all']) overflow.push(...fill(queues.get(k) ?? [], seq.get(k) ?? []));
  for (const g of overflow) {
    let t = tableOrder.find((x) => free(x) > 0 && !conflictAt(g, x) && sideOk(g, x));
    if (t === undefined) {
      t = tableOrder.find((x) => free(x) > 0 && !conflictAt(g, x));
      if (t !== undefined) sideMiss++;
    }
    if (t === undefined) {
      t = tableOrder.find((x) => free(x) > 0);
      if (t !== undefined) avoidMiss++;
    }
    if (t === undefined) unplaced.push(g.id);
    else put(g, t);
  }

  // 5. 卓の中の席: 上座の席から、入った順（格の順）に
  layout.tables.forEach((tg, t) => {
    const order = tg.seats.map((s, k) => ({ k, r: s.rank })).sort((a, b) => a.r - b.r).map((o) => o.k);
    const queue = members[t].filter((id) => !seats[t].includes(id));
    for (const k of order) {
      if (!queue.length) break;
      if (seats[t][k]) continue;
      seats[t][k] = queue.shift()!;
    }
  });

  if (unplaced.length) warnings.push(`席が ${unplaced.length} 席足りません。テーブルを増やすか、1 卓の人数を増やしてください。`);
  if (sideMiss) warnings.push(`${sideMiss} 人は自分の側の卓に入りきらず、反対側の卓に座っています。`);
  if (avoidMiss) warnings.push(`${avoidMiss} 人は「一緒にしない」組み合わせを守れませんでした（空いている卓がありません）。`);
  return { seats, unplaced, warnings };
}

export type Issue = { kind: 'avoid' | 'side' | 'absent' | 'missing'; text: string; ids: string[] };

/** 手直しのあとの確認（一緒にしない・反対側の卓・欠席の人が座っている・席のない出席者） */
export function findIssues(guests: Guest[], seats: Seats, layout: Layout, checkSides: boolean): Issue[] {
  const byId = new Map(guests.map((g) => [g.id, g]));
  const out: Issue[] = [];
  const seated = new Set<string>();
  seats.forEach((row, t) => {
    const ids = row.filter(Boolean);
    ids.forEach((id) => seated.add(id));
    const tg = layout.tables[t];
    if (!tg) return;
    for (let i = 0; i < ids.length; i++) {
      const a = byId.get(ids[i]);
      if (!a) continue;
      if (a.rsvp === 'no') out.push({ kind: 'absent', text: `${a.name}さんは欠席ですが、${tg.name}卓に座っています`, ids: [a.id] });
      if (checkSides && a.side !== 'none' && tg.side !== 'none' && tg.side !== a.side)
        out.push({ kind: 'side', text: `${a.name}さん（${a.side === 'groom' ? '新郎側' : '新婦側'}）が反対側の${tg.name}卓にいます`, ids: [a.id] });
      for (let j = i + 1; j < ids.length; j++) {
        const b = byId.get(ids[j]);
        if (b && avoids(a, b)) out.push({ kind: 'avoid', text: `${a.name}さんと${b.name}さんが同じ${tg.name}卓です（一緒にしない）`, ids: [a.id, b.id] });
      }
    }
  });
  const missing = attending(guests).filter((g) => !seated.has(g.id));
  if (missing.length) out.push({ kind: 'missing', text: `席の決まっていない出席者が ${missing.length} 人います`, ids: missing.map((g) => g.id) });
  return out;
}

export type CapacityReport = { attending: number; seats: number; diff: number; tablesNeeded: number; children: number; infants: number };

/** 人数と席数の過不足。tablesNeeded は今の 1 卓の人数で全員が座れる卓の数 */
export function capacityReport(guests: Guest[], venue0: Venue): CapacityReport {
  const v = normalizeVenue(venue0);
  const a = attending(guests);
  const seats = v.tables * v.perTable;
  return {
    attending: a.length,
    seats,
    diff: seats - a.length,
    tablesNeeded: Math.max(1, Math.ceil(a.length / v.perTable)),
    children: a.filter((g) => g.age === 'child').length,
    infants: a.filter((g) => g.age === 'infant').length,
  };
}

/** 手で置く: 招待客を席へ。座っている人がいれば入れ替え（元の席が無ければ未着席へ） */
export function placeGuest(seats: Seats, id: string, t: number, s: number): Seats {
  const next = seats.map((r) => r.slice());
  let from: { t: number; s: number } | null = null;
  next.forEach((row, ti) => {
    const si = row.indexOf(id);
    if (si >= 0) from = { t: ti, s: si };
  });
  const other = next[t]?.[s] ?? '';
  if (other === id) return next;
  const f = from as { t: number; s: number } | null;
  if (f) next[f.t][f.s] = other;
  next[t][s] = id;
  return next;
}

export function unseat(seats: Seats, id: string): Seats {
  return seats.map((r) => r.map((x) => (x === id ? '' : x)));
}

/** 卓の中を上座の順に詰める（空席を下座側へ） */
export function compactTable(seats: Seats, layout: Layout, t: number, byId: Map<string, Guest>): Seats {
  const next = seats.map((r) => r.slice());
  const tg = layout.tables[t];
  const order = tg.seats.map((s, k) => ({ k, r: s.rank })).sort((a, b) => a.r - b.r).map((o) => o.k);
  const ids = order.map((k) => next[t][k]).filter(Boolean);
  ids.sort((a, b) => (byId.get(a)?.rank ?? 9) - (byId.get(b)?.rank ?? 9));
  order.forEach((k, i) => (next[t][k] = ids[i] ?? ''));
  return next;
}

export const sideName = (s: Side) => (s === 'groom' ? '新郎側' : s === 'bride' ? '新婦側' : '共通');
