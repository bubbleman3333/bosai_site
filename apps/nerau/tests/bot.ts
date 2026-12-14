/** テスト用の自動操縦。いちばん近い敵を狙って撃ち、横に動き、ときどきダッシュ・ジャンプする。 */
import { Rng, angleDiff, clamp } from '../src/game/sim/math.ts';
import { EYE, emptyInput, type Enemy, type InputState, type World } from '../src/game/sim/world.ts';

export type BotOptions = { seed?: number; aimSpeed?: number; aimError?: number; dodge?: boolean };

export class Bot {
  readonly input: InputState = emptyInput();
  private rng: Rng;
  private strafe = 1;
  private strafeT = 0;
  constructor(private w: World, private o: BotOptions = {}) {
    this.rng = new Rng(o.seed ?? 7);
  }

  private target(): Enemy | null {
    const p = this.w.player;
    let best: Enemy | null = null;
    let bd = Infinity;
    for (const e of this.w.enemies) {
      if (!e.alive) continue;
      const d = Math.hypot(e.pos.x - p.pos.x, e.pos.y - p.pos.y, e.pos.z - p.pos.z) * (e.kind === 'bomber' ? 0.5 : 1);
      if (d < bd) {
        bd = d;
        best = e;
      }
    }
    return best;
  }

  step(dt: number): InputState {
    const w = this.w;
    const p = w.player;
    const i = this.input;
    i.jump = i.dash = i.reload = i.overdrive = false;
    i.weapon = null;
    i.weaponCycle = 0;
    i.fire = false;
    if (w.phase === 'choose') {
      w.chooseUpgrade(0);
      return i;
    }
    const t = this.target();
    this.strafeT -= dt;
    if (this.strafeT <= 0) {
      this.strafe = this.rng.sign();
      this.strafeT = this.rng.range(0.6, 1.8);
    }
    if (!t) {
      // 中央の近くへ戻る
      const yawC = Math.atan2(p.pos.x, p.pos.z - 12);
      i.yaw += angleDiff(yawC, i.yaw) * Math.min(1, dt * 3);
      i.moveZ = Math.hypot(p.pos.x, p.pos.z - 12) > 3 ? 1 : 0;
      i.moveX = 0;
      return i;
    }
    const ex = t.pos.x - Math.sin(t.yaw) * t.def.critF;
    const ez = t.pos.z - Math.cos(t.yaw) * t.def.critF;
    const ey = t.pos.y + (t.def.critR > 0 ? t.def.critY : t.def.bodyY);
    const dx = ex - p.pos.x;
    const dy = ey - (p.pos.y + EYE);
    const dz = ez - p.pos.z;
    const d = Math.hypot(dx, dz);
    const err = this.o.aimError ?? 0.02;
    const yaw = Math.atan2(-dx, -dz) + (this.rng.next() - 0.5) * err;
    const pitch = Math.atan2(dy, d) + (this.rng.next() - 0.5) * err;
    const k = Math.min(1, (this.o.aimSpeed ?? 9) * dt);
    i.yaw += angleDiff(yaw, i.yaw) * k;
    i.pitch = clamp(i.pitch + (pitch - i.pitch) * k, -1.4, 1.4);
    const off = Math.abs(angleDiff(yaw, i.yaw)) + Math.abs(pitch - i.pitch);
    i.fire = off < 0.06 + 0.5 / Math.max(d, 1);
    i.moveX = this.strafe;
    i.moveZ = d > 16 ? 0.6 : d < 8 ? -1 : 0;
    const ws = p.weapons;
    if (d < 9 && ws.scatter.unlocked && ws.scatter.ammo > 0) i.weapon = 'scatter';
    else if (d > 18 && ws.rail.unlocked && ws.rail.ammo > 0 && ws.rail.cooldown <= 0) i.weapon = 'rail';
    else if (ws.launcher.unlocked && ws.launcher.ammo > 0 && d > 10 && d < 30 && !t.def.flying) i.weapon = 'launcher';
    else i.weapon = 'rifle';
    if (this.o.dodge !== false) {
      if (this.rng.chance(dt * 0.5)) i.dash = true;
      if (this.rng.chance(dt * 0.6)) i.jump = true;
    }
    if (p.od >= 100) i.overdrive = true;
    return i;
  }
}

/** 自動操縦で seconds 秒ぶん進める。戻り値は終了時の要約 */
export function runBot(w: World, seconds: number, o: BotOptions = {}, dt = 1 / 60) {
  const bot = new Bot(w, o);
  let events = 0;
  const kinds = new Set<string>();
  for (let t = 0; t < seconds && w.phase !== 'over'; t += dt) {
    w.step(dt, bot.step(dt));
    for (const e of w.drain()) {
      events++;
      kinds.add(e.t);
    }
  }
  return { wave: w.waveN, hp: w.player.hp, score: w.score, kills: w.stats.kills, time: w.stats.time, phase: w.phase, events, kinds };
}
