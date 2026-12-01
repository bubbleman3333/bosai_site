/**
 * あみだくじ。縦線 n 本、横線は「段」ごとに隣り合う縦線の間に引く。
 * 同じ段で隣り合う横線（共通の縦線を持つ横線）は作らない → たどった結果は必ず全単射（1 対 1）になる。
 */
import { cryptoSource, randInt, type Source } from './rng.ts';

export type Rung = { level: number; gap: number };
export type Amida = { n: number; levels: number; rungs: Rung[] };

/**
 * 横線を自動で引く。density は 1 段・1 すき間あたりの横線の割合の目安（0.2〜0.6）。
 * すべてのすき間に最低 1 本は引く（線がないと左右が入れ替わらず、結果が読めてしまうため）。
 */
export function generateAmida(n: number, opts: { levels?: number; density?: number } = {}, src: Source = cryptoSource): Amida {
  const count = Math.max(1, Math.floor(n));
  const levels = Math.max(4, Math.floor(opts.levels ?? Math.min(24, Math.max(10, count * 2))));
  const density = Math.min(0.7, Math.max(0.1, opts.density ?? 0.4));
  const per = 1000;
  const thr = Math.round(density * per);
  const grid: boolean[][] = Array.from({ length: levels }, () => new Array<boolean>(Math.max(0, count - 1)).fill(false));
  for (let l = 0; l < levels; l++) {
    for (let g = 0; g < count - 1; g++) {
      if (g > 0 && grid[l][g - 1]) continue;
      if (randInt(per, src) < thr) grid[l][g] = true;
    }
  }
  // 横線のないすき間に 1 本足す（左右が空いている段を選ぶ）
  for (let g = 0; g < count - 1; g++) {
    if (grid.some((row) => row[g])) continue;
    const ok = grid.map((row, l) => (!row[g - 1] && !row[g + 1] ? l : -1)).filter((l) => l >= 0);
    const l = ok.length ? ok[randInt(ok.length, src)] : randInt(levels, src);
    grid[l][g] = true;
    if (g > 0) grid[l][g - 1] = false;
    if (g < count - 2) grid[l][g + 1] = false;
  }
  const rungs: Rung[] = [];
  grid.forEach((row, level) => row.forEach((on, gap) => on && rungs.push({ level, gap })));
  return { n: count, levels, rungs };
}

/** 横線を 1 本足す（参加者が線を足す演出）。足せる場所がなければそのまま */
export function addRung(a: Amida, src: Source = cryptoSource): Amida {
  if (a.n < 2) return a;
  const taken = new Set(a.rungs.map((r) => `${r.level}:${r.gap}`));
  const free: Rung[] = [];
  for (let level = 0; level < a.levels; level++)
    for (let gap = 0; gap < a.n - 1; gap++) {
      if (taken.has(`${level}:${gap}`) || taken.has(`${level}:${gap - 1}`) || taken.has(`${level}:${gap + 1}`)) continue;
      free.push({ level, gap });
    }
  if (!free.length) return a;
  const r = free[randInt(free.length, src)];
  return { ...a, rungs: [...a.rungs, r].sort((x, y) => x.level - y.level || x.gap - y.gap) };
}

/** 上の start 番目からたどったときの経路（[列, 段] の点の並び）と、たどり着いた列 */
export function trace(a: Amida, start: number): { end: number; path: Array<{ col: number; level: number }> } {
  const at = new Map<string, true>();
  for (const r of a.rungs) at.set(`${r.level}:${r.gap}`, true);
  let col = start;
  const path = [{ col, level: -1 }];
  for (let level = 0; level < a.levels; level++) {
    if (at.has(`${level}:${col - 1}`)) {
      path.push({ col, level });
      col -= 1;
      path.push({ col, level });
    } else if (at.has(`${level}:${col}`)) {
      path.push({ col, level });
      col += 1;
      path.push({ col, level });
    }
  }
  path.push({ col, level: a.levels });
  return { end: col, path };
}

/** 全員の結果（上の i 番目 → 下の何番目） */
export function permutation(a: Amida): number[] {
  return Array.from({ length: a.n }, (_, i) => trace(a, i).end);
}

/** 同じ段で隣り合う横線がないか（作りの確認） */
export function isValidAmida(a: Amida): boolean {
  const s = new Set(a.rungs.map((r) => `${r.level}:${r.gap}`));
  return a.rungs.every((r) => r.gap >= 0 && r.gap < a.n - 1 && r.level >= 0 && r.level < a.levels && !s.has(`${r.level}:${r.gap + 1}`));
}
