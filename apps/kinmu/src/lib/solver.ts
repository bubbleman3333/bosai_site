/**
 * シフトの自動作成。
 * 1) 固定セル・希望休を先に置く → 2) 1 日ずつ、必要人数を「条件を満たす人のうち、いちばん公平になる人」で埋める
 * → 3) 入れ替えの局所探索で、不足・下限未満・偏りを減らす。これを数回やり直して最もよいものを選ぶ。
 * 乱数はシード付き（mulberry32）なので、同じ条件とシードなら必ず同じ結果になる。
 */
import { mulberry32, shuffle } from './rng.ts';
import { akePattern, offPattern } from './sheet.ts';
import type { Member, Pattern, Sheet } from './types.ts';
import { makeCtx, penalty, validate, type Ctx, type Violation } from './validate.ts';

export type SolveOptions = { seed?: number; tries?: number; iterations?: number };
export type SolveResult = { cells: Sheet['cells']; violations: Violation[]; score: number; seed: number };

type Grid = string[][];

const isWork = (p: Pattern | undefined) => !!p && (p.kind === 'work' || p.kind === 'night');
const isDuty = (p: Pattern | undefined) => !!p && p.kind !== 'off';

function targets(s: Sheet, ctx: Ctx): number[] {
  const n = ctx.days.length;
  let total = 0;
  for (const r of ctx.req) for (const c of Object.values(r)) total += c;
  const M = s.members.length || 1;
  const lo = s.members.map((m) => m.minDays || 0);
  const hi = s.members.map((m) => (m.maxDays > 0 ? m.maxDays : n));
  // 水位合わせ: 上限・下限で切ったうえで、合計が必要人数の合計に近づく水位 t を二分探索
  let a = 0;
  let b = n;
  for (let k = 0; k < 40; k++) {
    const t = (a + b) / 2;
    const sum = lo.reduce((acc, l, i) => acc + Math.min(hi[i], Math.max(l, t)), 0);
    if (sum < total) a = t;
    else b = t;
  }
  void M;
  return lo.map((l, i) => Math.min(hi[i], Math.max(l, b)));
}

/** 公平さの評価（勤務日数の目標からのずれ、土日祝・夜勤の偏り） */
function fairness(s: Sheet, g: Grid, ctx: Ctx, tgt: number[]): number {
  const M = s.members.length;
  if (!M) return 0;
  let dev = 0;
  const we: number[] = [];
  const ni: number[] = [];
  for (let mi = 0; mi < M; mi++) {
    let w = 0;
    let wk = 0;
    let nt = 0;
    const row = g[mi];
    for (let i = 0; i < row.length; i++) {
      const p = ctx.pm.get(row[i]);
      if (!isWork(p)) continue;
      w++;
      if (ctx.days[i].weekend) wk++;
      if (p!.kind === 'night') nt++;
    }
    dev += (w - tgt[mi]) ** 2;
    we.push(wk);
    ni.push(nt);
  }
  const variance = (xs: number[]) => {
    const mean = xs.reduce((a, b) => a + b, 0) / xs.length;
    return xs.reduce((a, b) => a + (b - mean) ** 2, 0);
  };
  return dev * 8 + variance(we) * 3 + variance(ni) * 3;
}

function toCells(s: Sheet, g: Grid): Sheet['cells'] {
  const out: Sheet['cells'] = {};
  s.members.forEach((m, i) => (out[m.id] = g[i].slice()));
  return out;
}

function score(s: Sheet, g: Grid, ctx: Ctx, tgt: number[]): number {
  return penalty(validate(s, toCells(s, g), ctx)) + fairness(s, g, ctx, tgt);
}

const allowed = (m: Member, p: Pattern) => p.kind !== 'work' && p.kind !== 'night' ? true : m.allowed.length === 0 || m.allowed.includes(p.id);

function greedy(s: Sheet, ctx: Ctx, rnd: () => number, fixed: boolean[][], tgt: number[]): Grid {
  const n = ctx.days.length;
  const M = s.members.length;
  const off = offPattern(s)?.id ?? '';
  const ake = akePattern(s)?.id ?? off;
  const g: Grid = s.members.map((m, mi) => Array.from({ length: n }, (_, i) => (fixed[mi][i] ? s.cells[m.id][i] : '')));
  const wish = s.members.map((m) => s.wishes[m.id]);
  // 希望休は休みで埋めておく（固定セルが優先）
  for (let mi = 0; mi < M; mi++) for (let i = 0; i < n; i++) if (!fixed[mi][i] && wish[mi][i] === 'off') g[mi][i] = off || '-';
  const pm = ctx.pm;
  const days = new Array(M).fill(0);
  const hours = new Array(M).fill(0);
  const weekend = new Array(M).fill(0);
  const nights = new Array(M).fill(0);
  const count = (mi: number, i: number) => {
    const p = pm.get(g[mi][i]);
    if (!isWork(p)) return;
    days[mi]++;
    hours[mi] += ctx.hours.get(p!.id) ?? 0;
    if (ctx.days[i].weekend) weekend[mi]++;
    if (p!.kind === 'night') nights[mi]++;
  };
  for (let mi = 0; mi < M; mi++) for (let i = 0; i < n; i++) if (fixed[mi][i]) count(mi, i);
  // 固定の夜勤の翌日は明けにしておく
  const after = (mi: number, i: number) => {
    if (!s.rules.nightRest) return;
    if (i + 1 < n && !fixed[mi][i + 1] && (g[mi][i + 1] === '' || g[mi][i + 1] === off)) g[mi][i + 1] = ake || '-';
    if (s.rules.restAfterAke && i + 2 < n && !fixed[mi][i + 2] && g[mi][i + 2] === '') g[mi][i + 2] = off || '-';
  };
  for (let mi = 0; mi < M; mi++) for (let i = 0; i < n; i++) if (fixed[mi][i] && pm.get(g[mi][i])?.kind === 'night') after(mi, i);

  const ngOf = s.members.map((m) => s.rules.ngPairs.filter(([a, b]) => a === m.id || b === m.id).map(([a, b]) => s.members.findIndex((x) => x.id === (a === m.id ? b : a))));
  const maxC = s.rules.maxConsecutive;

  const runAround = (mi: number, i: number) => {
    let r = 1;
    for (let k = i - 1; k >= 0 && isDuty(pm.get(g[mi][k])); k--) r++;
    for (let k = i + 1; k < n && isDuty(pm.get(g[mi][k])); k++) r++;
    return r;
  };

  const eligible = (mi: number, p: Pattern, i: number) => {
    const m = s.members[mi];
    if (g[mi][i] !== '') return false;
    if (!allowed(m, p)) return false;
    if (m.maxDays > 0 && days[mi] + 1 > m.maxDays) return false;
    if (m.maxHours > 0 && hours[mi] + (ctx.hours.get(p.id) ?? 0) > m.maxHours + 1e-9) return false;
    if (maxC > 0) {
      let r = runAround(mi, i);
      // 夜勤なら翌日の明けも連勤に数える
      if (p.kind === 'night' && s.rules.nightRest && i + 1 < n && g[mi][i + 1] === '' && ake !== off) r++;
      if (r > maxC) return false;
    }
    if (i > 0) {
      const prev = pm.get(g[mi][i - 1]);
      if (s.rules.nightRest && prev?.kind === 'night') return false;
      if (s.rules.restAfterAke && prev?.kind === 'ake') return false;
    }
    if (p.kind === 'night' && s.rules.nightRest && i + 1 < n) {
      const next = g[mi][i + 1];
      if (next !== '' && next !== off && next !== ake && next !== '-') return false;
      // 翌日が希望休なら夜勤に入れない（明けになってしまうため）
      if (wish[mi][i + 1] === 'off') return false;
      if (s.rules.restAfterAke && i + 2 < n && isDuty(pm.get(g[mi][i + 2]))) return false;
    }
    for (const o of ngOf[mi]) if (o >= 0 && isWork(pm.get(g[o][i]))) return false;
    return true;
  };

  // 夜勤 → 候補が少ないパターン の順に埋める
  const workPatterns = s.patterns.filter((p) => isWork(p) && ctx.req.some((r) => (r[p.id] ?? 0) > 0));
  const N = n;
  for (let i = 0; i < N; i++) {
    const need: Record<string, number> = { ...ctx.req[i] };
    for (let mi = 0; mi < M; mi++) {
      const v = g[mi][i];
      if (need[v] !== undefined) need[v]--;
    }
    const order = shuffle(workPatterns, rnd).sort((a, b) => {
      if ((a.kind === 'night') !== (b.kind === 'night')) return a.kind === 'night' ? -1 : 1;
      const ca = s.members.filter((m) => allowed(m, a)).length;
      const cb = s.members.filter((m) => allowed(m, b)).length;
      return ca - cb;
    });
    for (const p of order) {
      for (let k = 0; k < (need[p.id] ?? 0); k++) {
        let best = -1;
        let bestScore = Infinity;
        for (let mi = 0; mi < M; mi++) {
          if (!eligible(mi, p, i)) continue;
          const m = s.members[mi];
          let sc = 0;
          if (wish[mi][i] === p.id) sc -= 100;
          else if (wish[mi][i]) sc += 6;
          // 目標日数に対する進み具合（その日までに期待される日数との差）
          const expected = (tgt[mi] * (i + 1)) / N;
          sc += (days[mi] - expected) * 6;
          if (m.minDays > 0) {
            const remain = N - i;
            if (m.minDays - days[mi] >= remain * 0.8) sc -= 20;
          }
          if (ctx.days[i].weekend) sc += weekend[mi] * 2;
          if (p.kind === 'night') sc += nights[mi] * 4;
          // 連勤は短めに
          let r = 0;
          for (let k2 = i - 1; k2 >= 0 && isDuty(pm.get(g[mi][k2])); k2--) r++;
          sc += r * 1.5;
          sc += rnd() * 3;
          if (sc < bestScore) {
            bestScore = sc;
            best = mi;
          }
        }
        if (best < 0) break;
        g[best][i] = p.id;
        count(best, i);
        if (p.kind === 'night') after(best, i);
      }
    }
  }
  for (let mi = 0; mi < M; mi++) for (let i = 0; i < n; i++) if (g[mi][i] === '' || g[mi][i] === '-') g[mi][i] = off;
  return g;
}

function improve(s: Sheet, g: Grid, ctx: Ctx, rnd: () => number, fixed: boolean[][], tgt: number[], iterations: number): { g: Grid; sc: number } {
  const n = ctx.days.length;
  const M = s.members.length;
  if (M === 0 || n === 0) return { g, sc: score(s, g, ctx, tgt) };
  const off = offPattern(s)?.id ?? '';
  const work = s.patterns.filter((p) => p.kind === 'work' && ctx.req.some((r) => (r[p.id] ?? 0) > 0));
  const kindOf = (v: string) => ctx.pm.get(v)?.kind;
  const free = (mi: number, i: number) => i >= 0 && i < n && !fixed[mi][i] && s.wishes[s.members[mi].id][i] !== 'off';
  /** 夜勤・明けは 2 日まとめて動かす。動かせる日勤・休みのセルか */
  const simple = (mi: number, i: number) => free(mi, i) && kindOf(g[mi][i]) !== 'night' && kindOf(g[mi][i]) !== 'ake';
  let cur = score(s, g, ctx, tgt);
  let best = cur;
  let bestG = g.map((r) => r.slice());
  // 焼きなまし: はじめは少し悪くなる手も受け入れ、だんだん厳しくする
  const T0 = 60;
  for (let it = 0; it < iterations; it++) {
    const T = T0 * (1 - it / iterations) + 0.01;
    const kind = rnd();
    const i = Math.floor(rnd() * n);
    const a = Math.floor(rnd() * M);
    const changes: [number, number, string][] = [];
    if (kind < 0.35 && M > 1) {
      // 同じ日の 2 人を入れ替える（夜勤なら翌日の明けも一緒に）
      const b = Math.floor(rnd() * M);
      if (a === b || g[a][i] === g[b][i] || !free(a, i) || !free(b, i)) continue;
      if (kindOf(g[a][i]) === 'ake' || kindOf(g[b][i]) === 'ake') continue;
      const span = (kindOf(g[a][i]) === 'night' || kindOf(g[b][i]) === 'night') && i + 1 < n ? 2 : 1;
      if (span === 2 && (!free(a, i + 1) || !free(b, i + 1))) continue;
      for (let k = 0; k < span; k++) changes.push([a, i + k, g[b][i + k]], [b, i + k, g[a][i + k]]);
    } else if (kind < 0.6 && M > 1) {
      // 2 人 × 2 日: a の i 日の勤務と b の j 日の勤務を交換（日ごとの人数も各人の日数も変わらない）
      const b = Math.floor(rnd() * M);
      const j = Math.floor(rnd() * n);
      if (a === b || i === j || !simple(a, i) || !simple(a, j) || !simple(b, i) || !simple(b, j)) continue;
      if (g[a][i] === g[b][i] || g[a][j] === g[b][j]) continue;
      changes.push([a, i, g[b][i]], [b, i, g[a][i]], [a, j, g[b][j]], [b, j, g[a][j]]);
    } else if (kind < 0.8) {
      // 1 人の勤務を別の日へ移す
      const j = Math.floor(rnd() * n);
      if (i === j || !simple(a, i) || !simple(a, j) || g[a][i] === g[a][j]) continue;
      changes.push([a, i, g[a][j]], [a, j, g[a][i]]);
    } else if (work.length) {
      // 1 人の 1 日を変える（休み ⇔ 勤務、または別の勤務へ）
      if (!simple(a, i)) continue;
      const curP = ctx.pm.get(g[a][i]);
      const next = isWork(curP) && rnd() < 0.5 ? off : work[Math.floor(rnd() * work.length)].id;
      if (next === g[a][i]) continue;
      changes.push([a, i, next]);
    } else continue;
    const prev = changes.map(([x, d]) => g[x][d]);
    for (const [x, d, v] of changes) g[x][d] = v;
    const sc = score(s, g, ctx, tgt);
    const delta = sc - cur;
    if (delta <= 0 || rnd() < Math.exp(-delta / T)) {
      cur = sc;
      if (sc < best) {
        best = sc;
        bestG = g.map((r) => r.slice());
      }
    } else changes.forEach(([x, d], k) => (g[x][d] = prev[k]));
  }
  return { g: bestG, sc: best };
}

export function solve(s: Sheet, o: SolveOptions = {}): SolveResult {
  const seed = Math.floor(o.seed ?? s.rules.seed ?? 1);
  const tries = o.tries ?? 6;
  const iterations = o.iterations ?? Math.min(4000, 40 * s.members.length * 8 + 600);
  const ctx = makeCtx(s);
  const fixed = s.members.map((m) => (s.locks[m.id] ?? []).map((x, i) => x && !!s.cells[m.id][i]));
  const tgt = targets(s, ctx);
  let best: { g: Grid; sc: number } | null = null;
  for (let t = 0; t < tries; t++) {
    const rnd = mulberry32((seed * 7919 + t * 104729) >>> 0);
    const g0 = greedy(s, ctx, rnd, fixed, tgt);
    const r = improve(s, g0, ctx, rnd, fixed, tgt, iterations);
    if (!best || r.sc < best.sc) best = r;
  }
  const cells = toCells(s, best!.g);
  return { cells, violations: validate(s, cells, ctx), score: best!.sc, seed };
}
