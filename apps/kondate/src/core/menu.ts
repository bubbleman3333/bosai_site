/**
 * 1 週間の献立の自動提案。シード（献立番号）が同じなら、同じ条件で同じ献立になる。
 * 守ること:
 *  - 主菜の主材料が前の日と続かない
 *  - 同じ主菜を 1 週間で 2 回使わない（候補が足りるとき）
 *  - 調理時間の上限・和洋中のしぼりこみ・使わない主材料
 *  - バランス: 同じジャンル（和・洋・中）が 3 日続かない。候補があればどのジャンルも 1 回は入る
 *  - 副菜・汁物は主菜と主材料がかぶらない（豚肉の主菜に豚汁、など）
 *  - 作り置き: 副菜を保存の目安の日数（最大 3 日）続けて出す
 */
import type { DayMenu, GenOpts, Genre, MainIng, Recipe, Week } from './types.ts';

export const DEFAULT_OPTS: GenOpts = { days: 7, maxTime: 0, balance: true, tsukurioki: false, soup: true, genres: [], avoid: [] };

/** 小さく速い疑似乱数（mulberry32） */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function mix(...xs: number[]): number {
  let h = 0x9e3779b9;
  for (const x of xs) {
    h ^= x >>> 0;
    h = Math.imul(h ^ (h >>> 16), 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
    h ^= h >>> 16;
  }
  return h >>> 0;
}

export function shuffle<T>(xs: T[], r: () => number): T[] {
  const a = xs.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export const newSeed = () => 1 + Math.floor(Math.random() * 99999);

export function normalizeOpts(o: Partial<GenOpts> | undefined): GenOpts {
  const x = { ...DEFAULT_OPTS, ...(o ?? {}) };
  return {
    days: Math.min(14, Math.max(1, Math.round(Number(x.days) || 7))),
    maxTime: Math.max(0, Math.round(Number(x.maxTime) || 0)),
    balance: x.balance !== false,
    tsukurioki: x.tsukurioki === true,
    soup: x.soup !== false,
    genres: Array.isArray(x.genres) ? x.genres.filter((g): g is Genre => g === 'wa' || g === 'yo' || g === 'chu') : [],
    avoid: Array.isArray(x.avoid) ? x.avoid.filter((m) => typeof m === 'string') as MainIng[] : [],
  };
}

const okTime = (r: Recipe, o: GenOpts) => !o.maxTime || r.time <= o.maxTime;

/** バランスをとるか（候補のジャンルが 1 つしかなければとらない） */
const balanceOn = (o: GenOpts, pool: Recipe[]) => o.balance && new Set(pool.map((x) => x.genre)).size >= 2;

export function mainPool(all: Recipe[], o: GenOpts): Recipe[] {
  return all.filter((r) => r.cat === 'main' && okTime(r, o) && (!o.genres.length || o.genres.includes(r.genre)) && !o.avoid.includes(r.main));
}

function subPool(all: Recipe[], cat: 'side' | 'soup', o: GenOpts): Recipe[] {
  const time = (r: Recipe) => !o.maxTime || r.time <= Math.max(o.maxTime, 15);
  return all.filter((r) => r.cat === cat && time(r) && !o.avoid.includes(r.main));
}

/** ジャンルの並びが「3 日続かない」を守っているか（i 日目を g にしたとき） */
function runOk(genres: (Genre | null)[], i: number, g: Genre): boolean {
  const n = Math.max(genres.length, i + 1);
  const at = (k: number) => (k === i ? g : genres[k] ?? null);
  for (let s = i - 2; s <= i; s++) {
    if (s < 0 || s + 2 >= n) continue;
    const a = at(s);
    if (a && a === at(s + 1) && a === at(s + 2)) return false;
  }
  return true;
}

/** 主菜を決める（深さ優先。乱数で並べた候補から条件に合うものを選ぶ） */
function pickMains(pool: Recipe[], o: GenOpts, r: () => number): { mains: Recipe[]; relaxed: boolean } | null {
  const days = o.days;
  const genresAvail = [...new Set(pool.map((x) => x.genre))];
  const bal = balanceOn(o, pool);
  const needAll = bal && days >= 3;
  const order = shuffle(pool, r);
  const uniq = pool.length >= days;
  let steps = 0;
  const tryWith = (strictAll: boolean, strictRun: boolean): Recipe[] | null => {
    const chosen: Recipe[] = [];
    const rec = (i: number): boolean => {
      if (++steps > 20000) return false;
      if (i === days) {
        if (strictAll && needAll) return genresAvail.every((g) => chosen.some((c) => c.genre === g));
        return true;
      }
      // 残りの日数で足りないジャンルを入れきれないなら戻る
      if (strictAll && needAll) {
        const missing = genresAvail.filter((g) => !chosen.some((c) => c.genre === g)).length;
        if (missing > days - i) return false;
      }
      const cands = shuffle(order, r);
      for (const c of cands) {
        const prev = chosen[i - 1];
        if (prev && prev.main === c.main) continue;
        if (uniq && chosen.includes(c)) continue;
        if (!uniq && prev === c) continue;
        if (strictRun && bal && !runOk(chosen.map((x) => x.genre), i, c.genre)) continue;
        chosen.push(c);
        if (rec(i + 1)) return true;
        chosen.pop();
      }
      return false;
    };
    return rec(0) ? chosen : null;
  };
  let m = tryWith(true, true);
  if (m) return { mains: m, relaxed: false };
  steps = 0;
  m = tryWith(false, true);
  if (m) return { mains: m, relaxed: true };
  steps = 0;
  m = tryWith(false, false);
  return m ? { mains: m, relaxed: true } : null;
}

/** 副菜・汁物の候補を、主菜と同じジャンルを先に、使っていないものを先に並べる */
function rankSubs(pool: Recipe[], main: Recipe, used: Set<string>, avoidMain: MainIng[], r: () => number): Recipe[] {
  const ok = pool.filter((x) => x.main === 'veg' || (x.main !== main.main && !avoidMain.includes(x.main)));
  const sh = shuffle(ok.length ? ok : pool, r);
  const score = (x: Recipe) => (used.has(x.id) ? 2 : 0) + (x.genre === main.genre ? 0 : 1);
  return sh.sort((a, b) => score(a) - score(b));
}

export type GenResult = { week: Week; relaxed: boolean; empty: boolean };

export function generateWeek(all: Recipe[], optsIn: Partial<GenOpts>, seed: number, start: string): GenResult {
  const o = normalizeOpts(optsIn);
  const r = rng(seed);
  const pool = mainPool(all, o);
  const week: Week = { start, seed, opts: o, days: [], rolls: Array(o.days).fill(0) };
  if (!pool.length) return { week, relaxed: true, empty: true };
  const picked = pickMains(pool, o, r);
  if (!picked) return { week, relaxed: true, empty: true };
  const mains = picked.mains;
  const sides = pickSides(all, o, mains, r);
  const soups = pickSoups(all, o, mains, sides, r);
  week.days = mains.map((m, i) => ({ main: m.id, side: sides[i]?.id ?? '', soup: o.soup ? soups[i]?.id ?? null : null }));
  return { week, relaxed: picked.relaxed, empty: false };
}

function pickSides(all: Recipe[], o: GenOpts, mains: Recipe[], r: () => number): Recipe[] {
  const out: Recipe[] = [];
  const used = new Set<string>();
  if (o.tsukurioki) {
    const pool = subPool(all, 'side', o).filter((x) => x.keep);
    let i = 0;
    while (i < mains.length && pool.length) {
      const span = mains.slice(i, i + 3);
      const ranked = rankSubs(pool, span[0], used, span.slice(1).map((m) => m.main), r);
      const s = ranked[0];
      const len = Math.max(1, Math.min(s.keep ?? 1, 3, mains.length - i));
      for (let k = 0; k < len; k++) out.push(s);
      used.add(s.id);
      i += len;
    }
    if (out.length === mains.length) return out;
    out.length = 0;
    used.clear();
  }
  const pool = subPool(all, 'side', o);
  for (const m of mains) {
    const s = rankSubs(pool, m, used, [], r)[0];
    if (s) {
      out.push(s);
      used.add(s.id);
    }
  }
  return out;
}

function pickSoups(all: Recipe[], o: GenOpts, mains: Recipe[], sides: Recipe[], r: () => number): Recipe[] {
  const out: Recipe[] = [];
  if (!o.soup) return out;
  const pool = subPool(all, 'soup', o);
  const used = new Set<string>();
  mains.forEach((m, i) => {
    const sideMain: MainIng[] = sides[i] && sides[i].main !== 'veg' ? [sides[i].main] : [];
    const ranked = rankSubs(pool, m, used, sideMain, r);
    const s = ranked.find((x) => x.main === 'veg' || !sideMain.includes(x.main)) ?? ranked[0];
    if (s) {
      out.push(s);
      used.add(s.id);
    }
  });
  return out;
}

export type Part = 'all' | 'main' | 'side' | 'soup';

/**
 * i 日目だけ入れ替える。ほかの日は変えない。前後の日の主材料・ジャンルの並び・ほかの日との重なりの条件を守る。
 * 候補がなければ null。
 */
export function rerollDay(all: Recipe[], week: Week, i: number, part: Part = 'all'): Week | null {
  const byId = new Map(all.map((x) => [x.id, x]));
  const o = week.opts;
  const rolls = week.rolls.slice();
  rolls[i] = (rolls[i] ?? 0) + 1;
  const r = rng(mix(week.seed, i + 1, rolls[i]));
  const days = week.days.map((d) => ({ ...d }));
  const cur = days[i];
  const mainOf = (k: number) => byId.get(days[k]?.main ?? '');

  if (part === 'all' || part === 'main') {
    const pool = mainPool(all, o);
    const others = days.filter((_, k) => k !== i).map((d) => d.main);
    const uniq = pool.length >= o.days;
    const genres = days.map((_, k) => mainOf(k)?.genre ?? null);
    const curMain = mainOf(i);
    const count = (g: Genre) => days.filter((_, k) => k !== i && mainOf(k)?.genre === g).length;
    const bal = balanceOn(o, pool);
    const needAll = bal && o.days >= 3;
    const avail = [...new Set(pool.map((x) => x.genre))];
    const ok = (c: Recipe, strict: boolean) => {
      if (c.id === cur.main) return false;
      if (mainOf(i - 1)?.main === c.main || mainOf(i + 1)?.main === c.main) return false;
      if (uniq && others.includes(c.id)) return false;
      if (!strict) return true;
      if (bal && !runOk(genres, i, c.genre)) return false;
      // このジャンルがこの日だけなら、ほかのジャンルにすると消えてしまう
      if (needAll && curMain && c.genre !== curMain.genre && count(curMain.genre) === 0 && avail.includes(curMain.genre)) return false;
      return true;
    };
    const cands = shuffle(pool, r);
    const pick = cands.find((c) => ok(c, true)) ?? cands.find((c) => ok(c, false));
    if (!pick) return null;
    cur.main = pick.id;
  }
  const main = byId.get(cur.main)!;
  const sideBlock = (() => {
    // 作り置きで同じ副菜が続く日は、その並び全部を入れ替える
    const ids: number[] = [i];
    if (!o.tsukurioki) return ids;
    for (let k = i - 1; k >= 0 && days[k].side === cur.side; k--) ids.unshift(k);
    for (let k = i + 1; k < days.length && days[k].side === cur.side; k++) ids.push(k);
    return ids;
  })();
  const sideClash = clashes(byId.get(cur.side), main);
  if (part === 'side' || sideClash || (part === 'all' && !(o.tsukurioki && sideBlock.length > 1))) {
    {
      const pool = subPool(all, 'side', o).filter((x) => !o.tsukurioki || x.keep);
      const used = new Set(days.filter((_, k) => !sideBlock.includes(k)).map((d) => d.side));
      const blockMains = sideBlock.map((k) => (k === i ? main : mainOf(k)!)).filter(Boolean);
      const ranked = rankSubs(pool, main, used, blockMains.map((m) => m.main), r).filter((x) => x.id !== cur.side && blockMains.every((m) => !clashes(x, m)));
      const s = ranked[0];
      if (s) for (const k of sideBlock) days[k].side = s.id;
      else if (part === 'side') return null;
    }
  }
  if (o.soup && (part === 'all' || part === 'soup' || (part !== 'side' && clashes(byId.get(cur.soup ?? ''), main)))) {
    const pool = subPool(all, 'soup', o);
    const used = new Set(days.filter((_, k) => k !== i).map((d) => d.soup ?? ''));
    const side = byId.get(days[i].side);
    const sideMain: MainIng[] = side && side.main !== 'veg' ? [side.main] : [];
    const ranked = rankSubs(pool, main, used, sideMain, r).filter((x) => x.id !== cur.soup && !clashes(x, main) && !sideMain.includes(x.main));
    const s = ranked[0];
    if (s) cur.soup = s.id;
    else if (part === 'soup') return null;
  }
  days[i] = { ...days[i], main: cur.main, soup: cur.soup };
  return { ...week, days, rolls };
}

/** 主菜と副菜・汁物の主材料がかぶるか（野菜は除く） */
export function clashes(sub: Recipe | undefined, main: Recipe): boolean {
  return !!sub && sub.main !== 'veg' && sub.main === main.main;
}

/** 条件を守っているかの確認（テスト・画面の注意に使う） */
export function checkWeek(all: Recipe[], week: Week): string[] {
  const byId = new Map(all.map((x) => [x.id, x]));
  const o = week.opts;
  const errs: string[] = [];
  const mains = week.days.map((d) => byId.get(d.main));
  if (mains.some((m) => !m)) return ['不明な主菜'];
  const ms = mains as Recipe[];
  const pool = mainPool(all, o);
  const bal = balanceOn(o, pool);
  ms.forEach((m, i) => {
    if (m.cat !== 'main') errs.push(`${i}: 主菜でない`);
    if (o.maxTime && m.time > o.maxTime) errs.push(`${i}: 時間オーバー ${m.title}`);
    if (o.genres.length && !o.genres.includes(m.genre)) errs.push(`${i}: ジャンル外`);
    if (o.avoid.includes(m.main)) errs.push(`${i}: 使わない主材料`);
    if (i > 0 && ms[i - 1].main === m.main) errs.push(`${i}: 主材料が連続 ${m.main}`);
    if (bal && i >= 2 && ms[i - 2].genre === m.genre && ms[i - 1].genre === m.genre) errs.push(`${i}: ジャンルが 3 日連続`);
    const side = byId.get(week.days[i].side);
    if (side && clashes(side, m)) errs.push(`${i}: 副菜の主材料がかぶる`);
    const soup = byId.get(week.days[i].soup ?? '');
    if (soup && clashes(soup, m)) errs.push(`${i}: 汁物の主材料がかぶる`);
    if (o.tsukurioki && side && !side.keep) errs.push(`${i}: 作り置きでない副菜`);
  });
  if (pool.length >= o.days && new Set(ms.map((m) => m.id)).size !== ms.length) errs.push('主菜の重複');
  if (bal && o.days >= 3) {
    const avail = [...new Set(pool.map((x) => x.genre))];
    for (const g of avail) if (!ms.some((m) => m.genre === g)) errs.push(`ジャンル ${g} がない`);
  }
  return errs;
}

/** YYYY-MM-DD の n 日後 */
export function addDays(ymd: string, n: number): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + n));
  return t.toISOString().slice(0, 10);
}

const WD = ['日', '月', '火', '水', '木', '金', '土'];
export function dayLabel(ymd: string): string {
  const [y, m, d] = ymd.split('-').map(Number);
  const w = new Date(Date.UTC(y, m - 1, d)).getUTCDay();
  return `${m}/${d}（${WD[w]}）`;
}

export function todayYmd(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
}

/** 献立の日の材料（主菜・副菜・汁物）。作り置きで続く副菜は最初の日だけ数える */
export function dishesForShopping(all: Recipe[], week: Week): Recipe[] {
  const byId = new Map(all.map((x) => [x.id, x]));
  const out: Recipe[] = [];
  week.days.forEach((d, i) => {
    const add = (id: string | null) => {
      const r = id ? byId.get(id) : undefined;
      if (r) out.push(r);
    };
    add(d.main);
    if (!(week.opts.tsukurioki && i > 0 && week.days[i - 1].side === d.side)) add(d.side);
    add(d.soup);
  });
  return out;
}

export type { DayMenu };
