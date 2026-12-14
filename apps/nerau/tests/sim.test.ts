import { describe, expect, it } from 'vitest';
import { raycastWorld, raySphere } from '../src/game/sim/collide.ts';
import { ENEMIES, ENEMY_ORDER } from '../src/game/sim/defs.ts';
import { buildLevel } from '../src/game/sim/level.ts';
import { Rng, lookDir, v3 } from '../src/game/sim/math.ts';
import { UPGRADES, baseMods, offerUpgrades } from '../src/game/sim/upgrades.ts';
import { damageScale, hpScale, isBossWave, planWave } from '../src/game/sim/waves.ts';
import { WEAPONS, WEAPON_ORDER, falloff, sustainedDps } from '../src/game/sim/weapons.ts';
import { World, emptyInput } from '../src/game/sim/world.ts';
import { runBot } from './bot.ts';

describe('当たり判定', () => {
  it('視線は yaw 0 で -Z を向き、炉心の壁に当たる', () => {
    const d = lookDir(0, 0);
    expect(d.z).toBeCloseTo(-1);
    const level = buildLevel();
    const t = raycastWorld(v3(0, 1.5, 15), d, 100, level.boxes);
    expect(t).toBeCloseTo(15 - 1.6, 3);
  });
  it('球との交差', () => {
    expect(raySphere(v3(0, 0, 0), v3(0, 0, -1), 0, 0, -10, 1)).toBeCloseTo(9);
    expect(raySphere(v3(0, 0, 0), v3(0, 0, -1), 5, 0, -10, 1)).toBe(Infinity);
  });
});

describe('武器と敵の定義', () => {
  it('武器は 4 種類で、どれも持続火力が極端に違わない', () => {
    expect(WEAPON_ORDER).toHaveLength(4);
    const dps = WEAPON_ORDER.map((id) => sustainedDps(WEAPONS[id]));
    expect(Math.max(...dps) / Math.min(...dps)).toBeLessThan(1.6);
    expect(WEAPONS.rifle.unlockAfterWave).toBe(0);
    expect(falloff(WEAPONS.scatter, 0)).toBe(1);
    expect(falloff(WEAPONS.scatter, 100)).toBe(WEAPONS.scatter.falloffMin);
  });
  it('敵は 7 種類。ボス以外は登場順に並ぶ', () => {
    expect(ENEMY_ORDER).toHaveLength(7);
    const waves = ENEMY_ORDER.filter((k) => k !== 'boss').map((k) => ENEMIES[k].fromWave);
    expect([...waves].sort((a, b) => a - b)).toEqual(waves);
  });
});

describe('ウェーブ', () => {
  it('5 ウェーブごとにボス。それ以外は、登場ずみの敵だけ', () => {
    for (let n = 1; n <= 20; n++) {
      const plan = planWave(n, new Rng(n));
      expect(plan.length).toBeGreaterThan(0);
      if (isBossWave(n)) expect(plan[0].kind).toBe('boss');
      else for (const s of plan) expect(ENEMIES[s.kind].fromWave).toBeLessThanOrEqual(n);
    }
    expect(planWave(1, new Rng(1)).length).toBeLessThan(planWave(8, new Rng(1)).length);
  });
  it('敵は進むほど強くなり、最初の 3 ウェーブは手加減する', () => {
    expect(hpScale(10)).toBeGreaterThan(hpScale(1));
    expect(damageScale(1)).toBeLessThan(damageScale(4));
  });
});

describe('強化カード', () => {
  it('18 種類。3 枚は重複せず、上限まで取ったカードは出ない', () => {
    expect(UPGRADES).toHaveLength(18);
    expect(new Set(UPGRADES.map((u) => u.id)).size).toBe(18);
    const taken: Record<string, number> = { homing: 1, damage: 8 };
    for (let s = 1; s < 60; s++) {
      const offer = offerUpgrades(taken, 5, new Rng(s));
      expect(offer).toHaveLength(3);
      expect(new Set(offer.map((u) => u.id)).size).toBe(3);
      for (const u of offer) expect(['homing', 'damage']).not.toContain(u.id);
    }
    const m = baseMods();
    UPGRADES.find((u) => u.id === 'damage')!.apply(m);
    expect(m.damage).toBeCloseTo(1.15);
  });
});

describe('ゲームの進行', () => {
  it('カウントダウンのあとにウェーブ 1 が始まり、撃てば弾が減る', () => {
    const w = new World({ seed: 7 });
    w.start();
    expect(w.phase).toBe('countdown');
    const inp = emptyInput();
    for (let i = 0; i < 60 * 4; i++) w.step(1 / 60, inp);
    expect(w.phase).toBe('fight');
    expect(w.waveN).toBe(1);
    inp.fire = true;
    for (let i = 0; i < 30; i++) w.step(1 / 60, inp);
    expect(w.player.weapons.rifle.ammo).toBeLessThan(WEAPONS.rifle.mag);
    expect(w.stats.shots).toBeGreaterThan(0);
  });
  it('自動操作でウェーブをクリアでき、強化を選ぶと次へ進む', { timeout: 60_000 }, () => {
    const w = new World({ seed: 3, difficulty: 'easy' });
    w.start();
    const r = runBot(w, 240, { aimSpeed: 10, aimError: 0.02, seed: 3 });
    expect(r.wave).toBeGreaterThanOrEqual(3);
    expect(r.kills).toBeGreaterThan(10);
    expect(Object.keys(w.taken).length).toBeGreaterThan(0);
    expect(w.player.weapons.scatter.unlocked).toBe(true);
  });
  it('体力が 0 になると終わる', () => {
    const w = new World({ seed: 1 });
    w.start();
    w.damagePlayer(9999, null, false);
    w.damagePlayer(9999, null, false);
    expect(w.phase).toBe('over');
    expect(w.player.alive).toBe(false);
  });
});
