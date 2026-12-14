/** ウェーブの編成。重さ（cost）の合計が予算に収まるように敵を選び、数体ずつの組で出す。 */
import { ENEMIES, type EnemyKind } from './defs.ts';
import type { Rng } from './math.ts';

export type Spawn = { kind: EnemyKind; at: number };

export const isBossWave = (n: number) => n % 5 === 0;
/** ウェーブごとの敵の体力の倍率 */
export const hpScale = (n: number) => 1 + 0.07 * (n - 1) + (n > 10 ? 0.05 * (n - 10) : 0);
/** ウェーブごとの敵の攻撃の倍率 */
/** 最初の 3 ウェーブは手加減する（操作に慣れる時間） */
export const damageScale = (n: number) => (1 + 0.035 * (n - 1)) * (n >= 4 ? 1 : 0.55 + 0.15 * (n - 1));
/** 同時に出ている敵の上限 */
export const aliveCap = (n: number) => 6 + Math.floor(Math.min(n * 1.5, 12));
export const waveBudget = (n: number) => 4 + n * 4.4 + Math.floor(n / 5) * 5;

const POOL: EnemyKind[] = ['drone', 'crawler', 'gunner', 'bomber', 'sniper', 'tank'];
const WEIGHTS: Record<string, number> = { drone: 5, crawler: 5, gunner: 3.5, bomber: 2.4, sniper: 1.6, tank: 1.1 };

export function planWave(n: number, rng: Rng): Spawn[] {
  const out: Spawn[] = [];
  if (isBossWave(n)) {
    const tier = n / 5;
    out.push({ kind: 'boss', at: 0 });
    // ボス戦の取り巻き（少しずつ）
    for (let t = 14; t < 150; t += Math.max(9, 16 - tier * 2)) {
      const kinds: EnemyKind[] = tier > 1 ? ['crawler', 'drone', 'gunner'] : ['crawler', 'drone'];
      const k = rng.pick(kinds);
      for (let i = 0; i < Math.min(2 + Math.floor(tier / 2), 4); i++) out.push({ kind: k, at: t + i * 0.4 });
    }
    return out;
  }
  let budget = waveBudget(n);
  const avail = POOL.filter((k) => ENEMIES[k].fromWave <= n);
  const picks: EnemyKind[] = [];
  // 新しく登場する敵は、そのウェーブで必ず見せる
  for (const k of avail) {
    if (ENEMIES[k].fromWave === n && n > 1) {
      picks.push(k);
      budget -= ENEMIES[k].cost;
    }
  }
  const caps: Partial<Record<EnemyKind, number>> = { sniper: 1 + Math.floor(n / 4), tank: Math.max(1, Math.floor((n - 3) / 3)), bomber: 2 + Math.floor(n / 2) };
  const count: Partial<Record<EnemyKind, number>> = {};
  for (const k of picks) count[k] = (count[k] ?? 0) + 1;
  let guard = 0;
  while (budget >= 1 && guard++ < 400) {
    const options = avail.filter((k) => ENEMIES[k].cost <= budget && (count[k] ?? 0) < (caps[k] ?? 999));
    if (!options.length) break;
    let r = rng.next() * options.reduce((a, k) => a + WEIGHTS[k], 0);
    let pick = options[0];
    for (const k of options) {
      r -= WEIGHTS[k];
      if (r <= 0) {
        pick = k;
        break;
      }
    }
    picks.push(pick);
    count[pick] = (count[pick] ?? 0) + 1;
    budget -= ENEMIES[pick].cost;
  }
  rng.shuffle(picks);
  // 3〜5 体ずつの組にして、数秒おきに出す
  let t = 0;
  let i = 0;
  while (i < picks.length) {
    const size = Math.min(picks.length - i, rng.int(3, 5));
    for (let j = 0; j < size; j++) out.push({ kind: picks[i + j], at: t + j * 0.35 });
    i += size;
    t += Math.max(3.2, 6.5 - n * 0.2) + rng.range(0, 1.5);
  }
  return out;
}
