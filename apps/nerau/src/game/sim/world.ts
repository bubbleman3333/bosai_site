/**
 * ゲームの世界（シミュレーション）。描画・音・入力装置には依存せず、入力（InputState）を受けて 1 コマ進め、
 * 起きたこと（Ev）を並べて返す。画面・音・HUD はこの出来事を読んで演出する。
 */
import { stepEnemy } from './ai.ts';
import { groundHeight, losClear, moveBody, newMoveResult, raySphere, raycastWorld, segmentWorld } from './collide.ts';
import { DIFFICULTIES, ENEMIES, type Difficulty, type DifficultyDef, type EnemyDef, type EnemyKind } from './defs.ts';
import { buildLevel, type Box, type Level } from './level.ts';
import { Rng, angleDiff, approach, clamp, damp, lookDir, v3, yawTo, type Vec3 } from './math.ts';
import { Nav } from './nav.ts';
import { baseMods, offerUpgrades, type Mods, type UpgradeDef } from './upgrades.ts';
import { aliveCap, damageScale, hpScale, isBossWave, planWave, type Spawn } from './waves.ts';
import { WEAPONS, WEAPON_ORDER, falloff, type WeaponDef, type WeaponId } from './weapons.ts';

export const EYE = 1.56;
export const PLAYER_R = 0.36;
export const PLAYER_H = 1.72;
export const RUN_SPEED = 7.6;
export const GRAVITY = 22;
export const JUMP_V = 8.2;
export const AIR_JUMP_V = 7.8;
export const DASH_SPEED = 23;
export const DASH_TIME = 0.17;
export const DASH_CD = 1.7;
export const OD_SCALE = 0.35;
export const COMBO_TIME = 4.5;
export const SPAWN_TIME = 0.9;
export const SHIELD_DELAY = 3.6;
const GROUND_ACCEL = 70;
const AIR_ACCEL = 26;
const SWITCH_TIME = 0.28;
const HOLSTER_RELOAD = 3.5;

export type InputState = {
  /** 右 +、前 +（-1〜1） */
  moveX: number;
  moveZ: number;
  yaw: number;
  pitch: number;
  fire: boolean;
  zoom: boolean;
  /** 以下は「押した瞬間」だけ true */
  jump: boolean;
  dash: boolean;
  reload: boolean;
  overdrive: boolean;
  weapon: WeaponId | null;
  weaponCycle: number;
};

export const emptyInput = (): InputState => ({ moveX: 0, moveZ: 0, yaw: 0, pitch: 0, fire: false, zoom: false, jump: false, dash: false, reload: false, overdrive: false, weapon: null, weaponCycle: 0 });

export type WeaponState = { unlocked: boolean; ammo: number; cooldown: number; reloadT: number; reloadDur: number; holstered: number };

export type Player = {
  pos: Vec3;
  vel: Vec3;
  yaw: number;
  pitch: number;
  onGround: boolean;
  hp: number;
  shield: number;
  shieldDelay: number;
  airJumpsLeft: number;
  dashCharges: number;
  dashRecharge: number;
  dashT: number;
  dashDir: Vec3;
  invuln: number;
  weapon: WeaponId;
  prevWeapon: WeaponId;
  switchT: number;
  weapons: Record<WeaponId, WeaponState>;
  bloom: number;
  kickPitch: number;
  kickYaw: number;
  zoom: number;
  /** オーバードライブのゲージ（0〜100）と残り時間 */
  od: number;
  odT: number;
  alive: boolean;
  coyote: number;
  jumpBuf: number;
  fallPeak: number;
  padCd: number;
  /** 段差を上がった分（視点をなめらかにするため、画面側が少しずつ戻す） */
  stepOffset: number;
  laserCd: number;
};

export type Enemy = {
  id: number;
  kind: EnemyKind;
  def: EnemyDef;
  pos: Vec3;
  vel: Vec3;
  yaw: number;
  hp: number;
  maxHp: number;
  alive: boolean;
  /** 出現の演出の残り時間（> 0 のあいだは動かない） */
  spawnT: number;
  flash: number;
  stagger: number;
  state: number;
  t: number;
  cd: number;
  cd2: number;
  /** 攻撃の向き（スナイパーの照準など） */
  aim: Vec3;
  aimLen: number;
  burst: number;
  side: number;
  seed: number;
  onGround: boolean;
  los: boolean;
  losT: number;
  /** 攻撃の予告の強さ（0〜1。画面で光らせる） */
  tell: number;
  /** ボス: 装甲の開き具合（0〜1）・段階・レーザーの角度・攻撃の順番 */
  open: number;
  phase: number;
  laser: number;
  laserOn: number;
  seq: number;
  dmgScale: number;
};

export type Projectile = {
  id: number;
  /** 0 = プレイヤー、1 = 敵 */
  owner: 0 | 1;
  kind: 'plasma' | 'bolt' | 'rocket' | 'orb';
  pos: Vec3;
  vel: Vec3;
  radius: number;
  damage: number;
  splash: number;
  splashDamage: number;
  life: number;
  alive: boolean;
  color: number;
};

export type Pickup = { id: number; kind: 'health' | 'energy'; pos: Vec3; vel: Vec3; life: number; alive: boolean; amount: number };

export type Ev =
  | { t: 'fire'; weapon: WeaponId }
  | { t: 'tracer'; weapon: WeaponId; x: number; y: number; z: number; wall: boolean }
  | { t: 'hit'; id: number; x: number; y: number; z: number; dmg: number; crit: boolean; kill: boolean }
  | { t: 'arc'; x0: number; y0: number; z0: number; x1: number; y1: number; z1: number }
  | { t: 'die'; id: number; kind: EnemyKind; x: number; y: number; z: number; dx: number; dz: number; score: number }
  | { t: 'spawn'; id: number; kind: EnemyKind; x: number; y: number; z: number }
  | { t: 'eshot'; kind: EnemyKind; x: number; y: number; z: number }
  | { t: 'explosion'; x: number; y: number; z: number; r: number; big: boolean }
  | { t: 'impact'; x: number; y: number; z: number; owner: 0 | 1 }
  | { t: 'hurt'; dmg: number; angle: number; shield: boolean }
  | { t: 'death' }
  | { t: 'pickup'; kind: 'health' | 'energy' }
  | { t: 'jump'; air: boolean }
  | { t: 'land'; v: number }
  | { t: 'dash' }
  | { t: 'pad' }
  | { t: 'slam'; x: number; y: number; z: number; r: number }
  | { t: 'reload'; weapon: WeaponId }
  | { t: 'reloaded'; weapon: WeaponId }
  | { t: 'switch'; weapon: WeaponId }
  | { t: 'wave'; n: number; boss: boolean }
  | { t: 'clear'; n: number; bonus: number; perfect: boolean }
  | { t: 'offer' }
  | { t: 'countdown'; n: number }
  | { t: 'unlock'; weapon: WeaponId }
  | { t: 'combo'; n: number }
  | { t: 'od'; on: boolean }
  | { t: 'tell'; id: number; kind: EnemyKind; what: 'aim' | 'lock' | 'stomp' | 'beep' | 'leap'; x: number; y: number; z: number }
  | { t: 'sniper'; x0: number; y0: number; z0: number; x1: number; y1: number; z1: number; hit: boolean }
  | { t: 'stomp'; x: number; y: number; z: number; r: number }
  | { t: 'boss'; what: 'rings' | 'barrage' | 'laser' | 'summon' | 'phase2' | 'dead' }
  | { t: 'melee'; id: number }
  | { t: 'blink'; x0: number; y0: number; z0: number; x1: number; y1: number; z1: number }
  | { t: 'laststand' };

export type Phase = 'idle' | 'countdown' | 'fight' | 'clear' | 'choose' | 'over';

export type Stats = { kills: number; shots: number; hits: number; crits: number; damage: number; damageTaken: number; bestCombo: number; time: number; bosses: number };

export type WorldOptions = { seed?: number; difficulty?: Difficulty };

const tmpDir = v3();
const tmpEye = v3();
const tmpA = v3();
const tmpB = v3();

export class World {
  readonly level: Level;
  readonly boxes: readonly Box[];
  readonly nav: Nav;
  readonly rng: Rng;
  readonly diff: DifficultyDef;
  time = 0;
  player!: Player;
  enemies: Enemy[] = [];
  projectiles: Projectile[] = [];
  pickups: Pickup[] = [];
  mods: Mods = baseMods();
  taken: Record<string, number> = {};
  offer: UpgradeDef[] = [];
  phase: Phase = 'idle';
  waveN = 0;
  phaseT = 0;
  waveElapsed = 0;
  waveDamageTaken = 0;
  queue: Spawn[] = [];
  score = 0;
  combo = 0;
  comboT = 0;
  stats: Stats = { kills: 0, shots: 0, hits: 0, crits: 0, damage: 0, damageTaken: 0, bestCombo: 0, time: 0, bosses: 0 };
  private events: Ev[] = [];
  private spare: Ev[] = [];
  private nextId = 1;
  private navT = 0;
  private readonly moveRes = newMoveResult();
  private lastCountdown = 0;

  constructor(opts: WorldOptions = {}) {
    this.level = buildLevel();
    this.boxes = this.level.boxes;
    this.nav = new Nav(this.level);
    this.rng = new Rng(opts.seed);
    this.diff = DIFFICULTIES[opts.difficulty ?? 'normal'];
    this.resetPlayer();
  }

  private resetPlayer(): void {
    const weapons = {} as Record<WeaponId, WeaponState>;
    for (const id of WEAPON_ORDER) {
      weapons[id] = { unlocked: WEAPONS[id].unlockAfterWave === 0, ammo: WEAPONS[id].mag, cooldown: 0, reloadT: 0, reloadDur: 1, holstered: 0 };
    }
    const s = this.level.playerStart;
    this.player = {
      pos: v3(s.x, s.y, s.z),
      vel: v3(),
      yaw: 0,
      pitch: 0,
      onGround: true,
      hp: this.mods.maxHp,
      shield: this.mods.maxShield,
      shieldDelay: 0,
      airJumpsLeft: this.mods.airJumps,
      dashCharges: this.mods.dashCharges,
      dashRecharge: DASH_CD,
      dashT: 0,
      dashDir: v3(),
      invuln: 0,
      weapon: 'rifle',
      prevWeapon: 'rifle',
      switchT: 0,
      weapons,
      bloom: 0,
      kickPitch: 0,
      kickYaw: 0,
      zoom: 0,
      od: 0,
      odT: 0,
      alive: true,
      coyote: 0,
      jumpBuf: 0,
      fallPeak: 0,
      padCd: 0,
      stepOffset: 0,
      laserCd: 0,
    };
  }

  /** 1 ウェーブ目のカウントダウンを始める */
  start(): void {
    this.phase = 'countdown';
    this.phaseT = 3.2;
    this.waveN = 0;
    this.lastCountdown = 4;
  }

  emit(e: Ev): void {
    this.events.push(e);
  }

  /** たまった出来事を受け取る（受け取った配列は次の drain まで有効） */
  drain(): Ev[] {
    const out = this.events;
    this.spare.length = 0;
    this.events = this.spare;
    this.spare = out;
    return out;
  }

  get magSize(): number {
    return this.magOf(this.player.weapon);
  }
  magOf(id: WeaponId): number {
    return Math.max(1, Math.round(WEAPONS[id].mag * this.mods.mag));
  }
  get timeScale(): number {
    return this.player.odT > 0 ? OD_SCALE : 1;
  }
  get comboMult(): number {
    return 1 + Math.min(Math.max(this.combo - 1, 0), 30) * 0.1;
  }
  /** まだ倒していない敵の数（これから出る分も含む） */
  get remaining(): number {
    let n = this.queue.length;
    for (const e of this.enemies) if (e.alive) n++;
    return n;
  }
  get aliveCount(): number {
    let n = 0;
    for (const e of this.enemies) if (e.alive) n++;
    return n;
  }
  get boss(): Enemy | null {
    for (const e of this.enemies) if (e.alive && e.kind === 'boss') return e;
    return null;
  }

  // ------------------------------------------------------------------ 1 コマ
  step(dt: number, input: InputState): void {
    if (this.phase === 'idle' || this.phase === 'choose') return;
    if (this.phase === 'over') {
      // 倒れたあとも、世界はゆっくり動かす（演出）
      this.time += dt * 0.25;
      this.stepEnemies(dt * 0.25);
      this.stepProjectiles(dt * 0.25);
      return;
    }
    this.time += dt;
    this.stats.time += dt;
    const p = this.player;
    this.stepPlayer(dt, input);
    this.stepWeapons(dt, input);
    const dtw = dt * this.timeScale;
    this.navT -= dt;
    if (this.navT <= 0) {
      this.navT = 0.2;
      this.nav.update(p.pos.x, p.pos.z, p.pos.y);
    }
    this.stepEnemies(dtw);
    this.stepProjectiles(dtw);
    this.stepPickups(dt);
    this.stepWave(dtw, dt);
    if (this.combo > 0) {
      this.comboT -= dt;
      if (this.comboT <= 0) this.combo = 0;
    }
    if (p.odT > 0) {
      p.odT -= dt;
      if (p.odT <= 0) {
        p.odT = 0;
        this.emit({ t: 'od', on: false });
      }
    }
  }

  // ------------------------------------------------------------------ プレイヤー
  private stepPlayer(dt: number, input: InputState): void {
    const p = this.player;
    const m = this.mods;
    p.yaw = input.yaw;
    p.pitch = clamp(input.pitch, -1.5, 1.5);
    p.kickPitch = damp(p.kickPitch, 0, 10, dt);
    p.kickYaw = damp(p.kickYaw, 0, 10, dt);
    p.invuln = Math.max(0, p.invuln - dt);
    p.padCd = Math.max(0, p.padCd - dt);
    p.laserCd = Math.max(0, p.laserCd - dt);
    p.zoom = approach(p.zoom, input.zoom ? 1 : 0, dt * 9);

    // 進みたい向き
    let mx = input.moveX;
    let mz = input.moveZ;
    const ml = Math.hypot(mx, mz);
    if (ml > 1) {
      mx /= ml;
      mz /= ml;
    }
    const sy = Math.sin(p.yaw);
    const cy = Math.cos(p.yaw);
    const wx = cy * mx - sy * mz;
    const wz = -sy * mx - cy * mz;
    const speed = RUN_SPEED * m.speed * (1 - 0.35 * p.zoom);

    // ダッシュ
    if (p.dashCharges < m.dashCharges) {
      p.dashRecharge -= dt;
      if (p.dashRecharge <= 0) {
        p.dashCharges++;
        p.dashRecharge = DASH_CD;
      }
    }
    if (input.dash && p.dashCharges > 0 && p.dashT <= 0) {
      p.dashCharges--;
      if (p.dashCharges === m.dashCharges - 1) p.dashRecharge = DASH_CD;
      p.dashT = DASH_TIME;
      if (ml > 0.1) {
        const l = Math.hypot(wx, wz);
        p.dashDir.x = wx / l;
        p.dashDir.z = wz / l;
      } else {
        p.dashDir.x = -sy;
        p.dashDir.z = -cy;
      }
      p.invuln = Math.max(p.invuln, DASH_TIME + 0.08);
      if (p.vel.y < 0) p.vel.y = 0;
      this.emit({ t: 'dash' });
    }

    if (p.dashT > 0) {
      p.vel.x = p.dashDir.x * DASH_SPEED;
      p.vel.z = p.dashDir.z * DASH_SPEED;
      p.dashT -= dt;
      if (p.dashT <= 0) {
        p.vel.x *= 0.42;
        p.vel.z *= 0.42;
      }
      p.vel.y -= GRAVITY * 0.15 * dt;
    } else {
      if (p.onGround) {
        p.vel.x = approach(p.vel.x, wx * speed, GROUND_ACCEL * dt);
        p.vel.z = approach(p.vel.z, wz * speed, GROUND_ACCEL * dt);
      } else if (ml > 0.01) {
        const cur = p.vel.x * wx + p.vel.z * wz;
        const add = clamp(speed - cur, 0, AIR_ACCEL * dt);
        p.vel.x += wx * add;
        p.vel.z += wz * add;
      }
      p.vel.y -= GRAVITY * dt;
    }

    // ジャンプ（押すのが少し早くても・足場を出た直後でも受けつける）
    if (input.jump) p.jumpBuf = 0.13;
    if (p.jumpBuf > 0) {
      p.jumpBuf -= dt;
      if (p.onGround || p.coyote > 0) {
        p.vel.y = JUMP_V;
        p.onGround = false;
        p.coyote = 0;
        p.jumpBuf = 0;
        this.emit({ t: 'jump', air: false });
      } else if (p.airJumpsLeft > 0) {
        p.vel.y = AIR_JUMP_V;
        p.airJumpsLeft--;
        p.jumpBuf = 0;
        this.emit({ t: 'jump', air: true });
      }
    }

    const wasGround = p.onGround;
    const vyBefore = p.vel.y;
    const res = moveBody(p.pos, p.vel, dt, PLAYER_R, PLAYER_H, this.boxes, wasGround, this.moveRes);
    if (res.stepped !== 0) p.stepOffset -= res.stepped;
    p.onGround = res.onGround;
    if (p.onGround) {
      if (!wasGround) {
        const drop = p.fallPeak - p.pos.y;
        this.emit({ t: 'land', v: -vyBefore });
        if (m.slam > 0 && drop >= 2.6) this.slam(m.slam * Math.min(1.8, 0.7 + drop / 6));
      }
      p.airJumpsLeft = m.airJumps;
      p.coyote = 0.1;
      p.fallPeak = p.pos.y;
    } else {
      p.coyote -= dt;
      if (p.pos.y > p.fallPeak) p.fallPeak = p.pos.y;
    }

    // ジャンプ台
    if (p.padCd <= 0 && p.pos.y < 0.2) {
      for (const pad of this.level.pads) {
        const dx = p.pos.x - pad.x;
        const dz = p.pos.z - pad.z;
        if (dx * dx + dz * dz < pad.r * pad.r) {
          p.vel.y = pad.vy;
          if (pad.vx !== 0 || pad.vz !== 0) {
            p.vel.x = pad.vx;
            p.vel.z = pad.vz;
          }
          p.onGround = false;
          p.coyote = 0;
          p.padCd = 0.5;
          p.airJumpsLeft = m.airJumps;
          p.fallPeak = p.pos.y;
          this.emit({ t: 'pad' });
          break;
        }
      }
    }

    // シールドは、しばらく被弾しなければ回復する
    if (p.shieldDelay > 0) p.shieldDelay -= dt;
    else if (p.shield < m.maxShield) p.shield = Math.min(m.maxShield, p.shield + 16 * m.shieldRegen * dt);

    // オーバードライブ
    if (input.overdrive && p.od >= 100 && p.odT <= 0) {
      p.od = 0;
      p.odT = m.odDuration;
      this.emit({ t: 'od', on: true });
    }
  }

  private slam(dmg: number): void {
    const p = this.player;
    const R = 6.5;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.alive) continue;
      const dx = e.pos.x - p.pos.x;
      const dz = e.pos.z - p.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > R + e.def.radius || Math.abs(e.pos.y + e.def.bodyY - p.pos.y) > 3.5) continue;
      const f = 1 - 0.5 * (d / R);
      this.damageEnemy(e, dmg * f, false, e.pos.x, e.pos.y + e.def.bodyY, e.pos.z, dx / (d || 1), dz / (d || 1), 8);
    }
    this.emit({ t: 'slam', x: p.pos.x, y: p.pos.y, z: p.pos.z, r: R });
  }

  // ------------------------------------------------------------------ 武器
  switchWeapon(id: WeaponId): boolean {
    const p = this.player;
    if (id === p.weapon || !p.weapons[id].unlocked) return false;
    const cur = p.weapons[p.weapon];
    cur.reloadT = 0;
    cur.holstered = 0;
    p.prevWeapon = p.weapon;
    p.weapon = id;
    p.switchT = SWITCH_TIME;
    p.bloom = 0;
    this.emit({ t: 'switch', weapon: id });
    return true;
  }

  private startReload(ws: WeaponState, def: WeaponDef, delay = 0): void {
    if (ws.reloadT > 0 || ws.ammo >= this.magOf(def.id)) return;
    ws.reloadDur = def.reload * this.mods.reload + delay;
    ws.reloadT = ws.reloadDur;
    this.emit({ t: 'reload', weapon: def.id });
  }

  private stepWeapons(dt: number, input: InputState): void {
    const p = this.player;
    for (const id of WEAPON_ORDER) {
      const s = p.weapons[id];
      if (s.cooldown > 0) s.cooldown -= dt;
      // しまっている武器は、しばらくすると自動で装填される
      if (id !== p.weapon && s.unlocked && s.ammo < this.magOf(id)) {
        s.holstered += dt;
        if (s.holstered >= HOLSTER_RELOAD) {
          s.ammo = this.magOf(id);
          s.holstered = 0;
        }
      }
    }
    if (input.weapon) this.switchWeapon(input.weapon);
    else if (input.weaponCycle !== 0) {
      const unlocked = WEAPON_ORDER.filter((id) => p.weapons[id].unlocked);
      if (unlocked.length > 1) {
        const i = unlocked.indexOf(p.weapon);
        this.switchWeapon(unlocked[(i + (input.weaponCycle > 0 ? 1 : unlocked.length - 1)) % unlocked.length]);
      }
    }
    const def = WEAPONS[p.weapon];
    const ws = p.weapons[p.weapon];
    p.bloom = Math.max(0, p.bloom - def.bloomMax * 2.2 * dt);
    if (p.switchT > 0) {
      p.switchT -= dt;
      return;
    }
    if (ws.reloadT > 0) {
      ws.reloadT -= dt;
      if (ws.reloadT <= 0) {
        ws.reloadT = 0;
        ws.ammo = this.magOf(def.id);
        this.emit({ t: 'reloaded', weapon: def.id });
      }
      return;
    }
    if (input.reload) this.startReload(ws, def);
    if (input.fire && ws.cooldown <= 0 && ws.reloadT <= 0) {
      if (ws.ammo <= 0) this.startReload(ws, def);
      else this.fire(def, ws);
    }
  }

  private fire(def: WeaponDef, ws: WeaponState): void {
    const p = this.player;
    const m = this.mods;
    ws.ammo--;
    ws.cooldown = def.interval / m.fireRate;
    this.stats.shots++;
    const yaw = p.yaw + p.kickYaw;
    const pitch = clamp(p.pitch + p.kickPitch, -1.55, 1.55);
    const spread = (def.spread + p.bloom) * (1 - 0.6 * p.zoom) * (p.onGround ? 1 : 1.2);
    tmpEye.x = p.pos.x;
    tmpEye.y = p.pos.y + EYE;
    tmpEye.z = p.pos.z;
    this.emit({ t: 'fire', weapon: def.id });

    if (def.projectile) {
      lookDir(yaw, pitch, tmpDir);
      const pr = def.projectile;
      this.addProjectile({
        owner: 0,
        kind: 'plasma',
        x: tmpEye.x + tmpDir.x * 0.7,
        y: tmpEye.y + tmpDir.y * 0.7 - 0.12,
        z: tmpEye.z + tmpDir.z * 0.7,
        vx: tmpDir.x * pr.speed,
        vy: tmpDir.y * pr.speed,
        vz: tmpDir.z * pr.speed,
        radius: pr.radius,
        damage: def.damage,
        splash: pr.splash * (0.8 + 0.2 * m.splash),
        splashDamage: pr.splashDamage * m.splash,
        life: 4,
        color: def.color,
      });
    } else {
      let anyHit = false;
      // 散弾は、敵ごとに合計して 1 つの数字で見せる
      const acc = new Map<Enemy, { dmg: number; crit: boolean; x: number; y: number; z: number }>();
      for (let i = 0; i < def.pellets; i++) {
        const a = this.rng.next() * Math.PI * 2;
        const r = Math.sqrt(this.rng.next()) * spread;
        lookDir(yaw + Math.cos(a) * r, clamp(pitch + Math.sin(a) * r, -1.56, 1.56), tmpDir);
        const tWall = raycastWorld(tmpEye, tmpDir, def.range, this.boxes);
        let endT = tWall;
        let wall = tWall < def.range;
        if (def.pierce) {
          for (let j = 0; j < this.enemies.length; j++) {
            const e = this.enemies[j];
            if (!e.alive) continue;
            const h = this.hitTest(e, tmpEye, tmpDir);
            if (h.t >= tWall) continue;
            anyHit = true;
            this.damageEnemy(e, def.damage * falloff(def, h.t), h.crit, tmpEye.x + tmpDir.x * h.t, tmpEye.y + tmpDir.y * h.t, tmpEye.z + tmpDir.z * h.t, tmpDir.x, tmpDir.z, def.knock, def);
          }
        } else {
          let best: Enemy | null = null;
          let bestT = tWall;
          let bestCrit = false;
          for (let j = 0; j < this.enemies.length; j++) {
            const e = this.enemies[j];
            if (!e.alive) continue;
            const h = this.hitTest(e, tmpEye, tmpDir);
            if (h.t < bestT) {
              bestT = h.t;
              best = e;
              bestCrit = h.crit;
            }
          }
          if (best) {
            anyHit = true;
            endT = bestT;
            wall = false;
            const dmg = def.damage * falloff(def, bestT);
            const hx = tmpEye.x + tmpDir.x * bestT;
            const hy = tmpEye.y + tmpDir.y * bestT;
            const hz = tmpEye.z + tmpDir.z * bestT;
            if (def.pellets > 1) {
              const a2 = acc.get(best);
              if (a2) {
                a2.dmg += dmg * (bestCrit ? def.crit + m.crit : 1);
                a2.crit = a2.crit || bestCrit;
              } else acc.set(best, { dmg: dmg * (bestCrit ? def.crit + m.crit : 1), crit: bestCrit, x: hx, y: hy, z: hz });
            } else {
              this.damageEnemy(best, dmg, bestCrit, hx, hy, hz, tmpDir.x, tmpDir.z, def.knock, def);
            }
          }
        }
        this.emit({ t: 'tracer', weapon: def.id, x: tmpEye.x + tmpDir.x * endT, y: tmpEye.y + tmpDir.y * endT, z: tmpEye.z + tmpDir.z * endT, wall });
      }
      for (const [e, a] of acc) {
        lookDir(yaw, pitch, tmpDir);
        this.damageEnemy(e, a.dmg, a.crit, a.x, a.y, a.z, tmpDir.x, tmpDir.z, def.knock, undefined, true);
      }
      if (anyHit) this.stats.hits++;
    }

    p.kickPitch += def.kick * (0.75 + 0.5 * this.rng.next());
    p.kickYaw += def.kick * 0.35 * (this.rng.next() * 2 - 1);
    p.bloom = Math.min(def.bloomMax, p.bloom + def.bloom);
    if (ws.ammo <= 0) this.startReload(ws, def, Math.min(0.25, def.interval * 0.5));
  }

  private readonly hitRes = { t: Infinity, crit: false };
  /** レイが敵に当たるか。弱点の球に先に当たれば crit */
  hitTest(e: Enemy, o: Vec3, d: Vec3): { t: number; crit: boolean } {
    const def = e.def;
    const res = this.hitRes;
    const tb = raySphere(o, d, e.pos.x, e.pos.y + def.bodyY, e.pos.z, def.bodyR * 1.06);
    res.t = tb;
    res.crit = false;
    if (def.critR > 0 && (e.kind !== 'boss' || e.open > 0.5)) {
      const fx = -Math.sin(e.yaw) * def.critF;
      const fz = -Math.cos(e.yaw) * def.critF;
      const tc = raySphere(o, d, e.pos.x + fx, e.pos.y + def.critY, e.pos.z + fz, def.critR);
      if (tc < Infinity && tc <= tb + 0.7) {
        res.t = Math.min(tc, tb);
        res.crit = true;
      }
    }
    return res;
  }

  /** 敵にダメージ。preScaled は弱点倍率をすでに掛けてあるとき */
  damageEnemy(e: Enemy, dmg: number, crit: boolean, x: number, y: number, z: number, dx: number, dz: number, knock: number, src?: WeaponDef, preScaled = false): void {
    if (!e.alive) return;
    const m = this.mods;
    let d = dmg * m.damage;
    if (crit && !preScaled) d *= (src ? src.crit : 1.5) + m.crit;
    e.hp -= d;
    e.flash = 0.12;
    if (e.def.mass < 3) e.stagger = Math.max(e.stagger, 0.12);
    this.stats.damage += d;
    const k = knock / e.def.mass;
    e.vel.x += dx * k;
    e.vel.z += dz * k;
    const kill = e.hp <= 0;
    this.emit({ t: 'hit', id: e.id, x, y, z, dmg: d, crit, kill });
    const p = this.player;
    if (crit) {
      this.stats.crits++;
      if (p.odT <= 0) p.od = Math.min(100, p.od + 1.2 * m.odCharge);
    }
    if (kill) this.killEnemy(e, dx, dz, true);
    if (src && src.id === 'rifle' && m.ricochet > 0) this.arcTo(e, m.ricochet, d * 0.5, x, y, z, 9);
    if (crit && src && m.chain > 0) this.arcTo(e, m.chain, 28, x, y, z, 8);
  }

  /** 近くの敵へ跳ねるダメージ（跳弾・連鎖電撃） */
  private arcTo(from: Enemy, count: number, dmg: number, x: number, y: number, z: number, range: number): void {
    const used = new Set<Enemy>([from]);
    let sx = x;
    let sy = y;
    let sz = z;
    for (let n = 0; n < count; n++) {
      let best: Enemy | null = null;
      let bd = range;
      for (const e of this.enemies) {
        if (!e.alive || used.has(e)) continue;
        const d = Math.hypot(e.pos.x - sx, e.pos.y + e.def.bodyY - sy, e.pos.z - sz);
        if (d < bd) {
          bd = d;
          best = e;
        }
      }
      if (!best) return;
      used.add(best);
      const tx = best.pos.x;
      const ty = best.pos.y + best.def.bodyY;
      const tz = best.pos.z;
      this.emit({ t: 'arc', x0: sx, y0: sy, z0: sz, x1: tx, y1: ty, z1: tz });
      const l = Math.hypot(tx - sx, tz - sz) || 1;
      this.damageEnemy(best, dmg / this.mods.damage, false, tx, ty, tz, (tx - sx) / l, (tz - sz) / l, 1);
      sx = tx;
      sy = ty;
      sz = tz;
    }
  }

  killEnemy(e: Enemy, dx: number, dz: number, byPlayer: boolean): void {
    if (!e.alive) return;
    e.alive = false;
    e.hp = 0;
    const p = this.player;
    const m = this.mods;
    let gained = 0;
    if (byPlayer) {
      this.stats.kills++;
      this.combo++;
      this.comboT = COMBO_TIME;
      if (this.combo > this.stats.bestCombo) this.stats.bestCombo = this.combo;
      if (this.combo >= 3) this.emit({ t: 'combo', n: this.combo });
      gained = Math.round(e.def.score * this.comboMult * this.diff.score);
      this.score += gained;
      if (p.odT <= 0) p.od = Math.min(100, p.od + (e.kind === 'boss' ? 60 : e.kind === 'tank' ? 16 : 6.5) * m.odCharge);
      if (m.lifesteal > 0 && p.alive) p.hp = Math.min(m.maxHp, p.hp + m.lifesteal);
      // 体力が少ないほど回復オーブが出やすい
      const need = 1 - p.hp / m.maxHp;
      const chance = (0.1 + need * 0.45) * m.orbRate;
      const drops = e.kind === 'boss' ? 8 : e.kind === 'tank' ? 3 : this.rng.chance(chance) ? 1 : 0;
      for (let i = 0; i < drops; i++) this.addPickup('health', e.pos.x, e.pos.y + e.def.bodyY, e.pos.z, e.kind === 'boss' ? 14 : 12);
      if (e.kind === 'boss') this.stats.bosses++;
    }
    this.emit({ t: 'die', id: e.id, kind: e.kind, x: e.pos.x, y: e.pos.y + e.def.bodyY, z: e.pos.z, dx, dz, score: gained });
    if (e.kind === 'bomber') {
      // 撃ち落とした機雷は、まわりの敵を巻きこんで爆発する
      this.explode(e.pos.x, e.pos.y, e.pos.z, 4.8, byPlayer ? 75 : 0, byPlayer ? 16 : 34 * e.dmgScale, false);
    }
    if (e.kind === 'boss') {
      this.emit({ t: 'boss', what: 'dead' });
      // 取り巻きも止まる
      for (const o of this.enemies) if (o.alive && o !== e) this.killEnemy(o, 0, 0, false);
      this.queue.length = 0;
      for (const pr of this.projectiles) if (pr.owner === 1) pr.alive = false;
    }
  }

  /** 爆発。enemyDmg は敵へ（プレイヤーの強化が乗る）、playerDmg はプレイヤーへ */
  explode(x: number, y: number, z: number, r: number, enemyDmg: number, playerDmg: number, own: boolean): void {
    this.emit({ t: 'explosion', x, y, z, r, big: r > 6 });
    if (enemyDmg > 0) {
      for (let i = 0; i < this.enemies.length; i++) {
        const e = this.enemies[i];
        if (!e.alive) continue;
        const ex = e.pos.x - x;
        const ey = e.pos.y + e.def.bodyY - y;
        const ez = e.pos.z - z;
        const d = Math.hypot(ex, ey, ez) - e.def.bodyR;
        if (d > r) continue;
        const f = 1 - 0.65 * clamp(d / r, 0, 1);
        const l = Math.hypot(ex, ez) || 1;
        this.damageEnemy(e, enemyDmg * f, false, e.pos.x, e.pos.y + e.def.bodyY, e.pos.z, ex / l, ez / l, 7 * f);
      }
    }
    const p = this.player;
    if (!p.alive) return;
    const px = p.pos.x - x;
    const py = p.pos.y + 0.9 - y;
    const pz = p.pos.z - z;
    const d = Math.hypot(px, py, pz);
    if (d > r + 0.4) return;
    const f = 1 - 0.7 * clamp(d / r, 0, 1);
    if (own) {
      // 自分の爆風: 少しのダメージと、大きく飛ばす力（ロケットジャンプ）
      const l = d || 1;
      p.vel.x += (px / l) * 9 * f;
      p.vel.z += (pz / l) * 9 * f;
      p.vel.y = Math.max(p.vel.y, 0) + (4 + 7 * Math.max(0, py / l)) * f;
      p.onGround = false;
      this.damagePlayer(playerDmg * f, null, false);
    } else if (playerDmg > 0) {
      tmpA.x = x;
      tmpA.y = y;
      tmpA.z = z;
      this.damagePlayer(playerDmg * f, tmpA, true);
    }
  }

  /** プレイヤーにダメージ。src は攻撃元（向きの表示に使う）。scaled は難易度の倍率を掛けるか */
  damagePlayer(dmg: number, src: Vec3 | null, scaled = true): boolean {
    const p = this.player;
    if (!p.alive || this.phase === 'over' || dmg <= 0) return false;
    if (p.invuln > 0 && scaled) return false;
    let d = scaled ? dmg * this.diff.enemyDamage : dmg;
    const total = d;
    const hadShield = p.shield > 0;
    if (p.shield > 0) {
      const a = Math.min(p.shield, d);
      p.shield -= a;
      d -= a;
    }
    let lastStand = false;
    if (d > 0) {
      // 体力が十分あるときは、一撃では倒れない
      if (p.hp > 30 && d >= p.hp) {
        d = p.hp - 1;
        lastStand = true;
        p.invuln = Math.max(p.invuln, 0.7);
      }
      p.hp -= d;
    }
    p.shieldDelay = SHIELD_DELAY;
    this.stats.damageTaken += total;
    this.waveDamageTaken += total;
    const angle = src ? angleDiff(yawTo(p.pos, src), p.yaw) : 0;
    this.emit({ t: 'hurt', dmg: total, angle, shield: hadShield && d <= 0 });
    if (lastStand) this.emit({ t: 'laststand' });
    if (p.hp <= 0) {
      p.hp = 0;
      p.alive = false;
      this.phase = 'over';
      p.odT = 0;
      this.emit({ t: 'death' });
    }
    return true;
  }

  // ------------------------------------------------------------------ 敵
  spawnEnemy(kind: EnemyKind, at?: Vec3): Enemy {
    const def = ENEMIES[kind];
    const p = this.player;
    const pos = v3();
    if (at) {
      pos.x = at.x;
      pos.y = at.y;
      pos.z = at.z;
    } else if (kind === 'boss') {
      pos.x = 0;
      pos.y = 30;
      pos.z = p.pos.z > 0 ? -16 : 16;
    } else if (def.flying) {
      for (let i = 0; i < 8; i++) {
        const a = this.rng.next() * Math.PI * 2;
        pos.x = clamp(Math.cos(a) * 40, -33, 33);
        pos.z = clamp(Math.sin(a) * 40, -33, 33);
        if (Math.hypot(pos.x - p.pos.x, pos.z - p.pos.z) > 15) break;
      }
      pos.y = this.rng.range(7, 11);
    } else {
      const cands = this.level.groundSpawns.filter((s) => Math.hypot(s.x - p.pos.x, s.z - p.pos.z) > 17);
      const s = this.rng.pick(cands.length ? cands : this.level.groundSpawns);
      pos.x = s.x + this.rng.range(-1.3, 1.3);
      pos.z = s.z + this.rng.range(-1.3, 1.3);
      pos.y = 0;
    }
    const tier = Math.max(1, Math.floor(this.waveN / 5));
    const hp = kind === 'boss' ? def.hp * (1 + 0.8 * (tier - 1)) * this.diff.enemyHp : def.hp * hpScale(Math.max(1, this.waveN)) * this.diff.enemyHp;
    const e: Enemy = {
      id: this.nextId++,
      kind,
      def,
      pos,
      vel: v3(),
      yaw: yawTo(pos, p.pos),
      hp,
      maxHp: hp,
      alive: true,
      spawnT: kind === 'boss' ? 3.2 : SPAWN_TIME,
      flash: 0,
      stagger: 0,
      state: 0,
      t: 0,
      cd: this.rng.range(0.6, 2.2),
      cd2: this.rng.range(1.5, 4),
      aim: v3(0, 0, -1),
      aimLen: 0,
      burst: 0,
      side: this.rng.sign(),
      seed: this.rng.next(),
      onGround: !def.flying,
      los: false,
      losT: 0,
      tell: 0,
      open: 0,
      phase: 1,
      laser: 0,
      laserOn: 0,
      seq: 0,
      dmgScale: damageScale(Math.max(1, this.waveN)),
    };
    this.enemies.push(e);
    this.emit({ t: 'spawn', id: e.id, kind, x: pos.x, y: pos.y + def.bodyY, z: pos.z });
    return e;
  }

  private stepEnemies(dt: number): void {
    const list = this.enemies;
    const p = this.player;
    for (let i = 0; i < list.length; i++) {
      const e = list[i];
      if (!e.alive) continue;
      if (e.flash > 0) e.flash -= dt;
      if (e.stagger > 0) e.stagger -= dt;
      if (e.spawnT > 0) {
        e.spawnT -= dt;
        if (e.kind === 'boss') e.pos.y = damp(e.pos.y, 7, 1.6, dt);
        continue;
      }
      e.losT -= dt;
      if (e.losT <= 0) {
        e.losT = 0.18 + e.seed * 0.12;
        tmpA.x = e.pos.x;
        tmpA.y = e.pos.y + (e.def.flying ? 0 : e.def.critY);
        tmpA.z = e.pos.z;
        tmpB.x = p.pos.x;
        tmpB.y = p.pos.y + 1.1;
        tmpB.z = p.pos.z;
        e.los = losClear(tmpA, tmpB, this.boxes);
      }
      stepEnemy(this, e, dt);
    }
    // 敵どうし・敵とプレイヤーが重ならないように押し分ける
    for (let i = 0; i < list.length; i++) {
      const a = list[i];
      if (!a.alive || a.kind === 'boss') continue;
      for (let j = i + 1; j < list.length; j++) {
        const b = list[j];
        if (!b.alive || b.kind === 'boss') continue;
        const dx = b.pos.x - a.pos.x;
        const dz = b.pos.z - a.pos.z;
        const min = (a.def.radius + b.def.radius) * 0.9;
        const d2 = dx * dx + dz * dz;
        if (d2 >= min * min || Math.abs(a.pos.y - b.pos.y) > 2) continue;
        const d = Math.sqrt(d2) || 0.001;
        const push = ((min - d) / d) * 0.5;
        const wa = b.def.mass / (a.def.mass + b.def.mass);
        a.pos.x -= dx * push * wa * 2;
        a.pos.z -= dz * push * wa * 2;
        b.pos.x += dx * push * (1 - wa) * 2;
        b.pos.z += dz * push * (1 - wa) * 2;
      }
      if (!a.def.flying && a.state !== 2) {
        const dx = a.pos.x - p.pos.x;
        const dz = a.pos.z - p.pos.z;
        const min = a.def.radius + PLAYER_R;
        const d2 = dx * dx + dz * dz;
        if (d2 < min * min && Math.abs(a.pos.y - p.pos.y) < 1.6) {
          const d = Math.sqrt(d2) || 0.001;
          a.pos.x = p.pos.x + (dx / d) * min;
          a.pos.z = p.pos.z + (dz / d) * min;
        }
      }
    }
    // 倒した敵を取り除く
    let n = 0;
    for (let i = 0; i < list.length; i++) if (list[i].alive) list[n++] = list[i];
    list.length = n;
  }

  // ------------------------------------------------------------------ 弾
  addProjectile(o: { owner: 0 | 1; kind: Projectile['kind']; x: number; y: number; z: number; vx: number; vy: number; vz: number; radius: number; damage: number; splash?: number; splashDamage?: number; life: number; color: number }): Projectile {
    const pr: Projectile = {
      id: this.nextId++,
      owner: o.owner,
      kind: o.kind,
      pos: v3(o.x, o.y, o.z),
      vel: v3(o.vx, o.vy, o.vz),
      radius: o.radius,
      damage: o.damage,
      splash: o.splash ?? 0,
      splashDamage: o.splashDamage ?? 0,
      life: o.life,
      alive: true,
      color: o.color,
    };
    this.projectiles.push(pr);
    return pr;
  }

  private stepProjectiles(dt: number): void {
    const list = this.projectiles;
    const p = this.player;
    for (let i = 0; i < list.length; i++) {
      const pr = list[i];
      if (!pr.alive) continue;
      pr.life -= dt;
      if (pr.life <= 0) {
        pr.alive = false;
        if (pr.splash > 0) this.projectileExplode(pr);
        continue;
      }
      if (pr.owner === 0 && this.mods.homing > 0) this.steer(pr, dt);
      tmpA.x = pr.pos.x;
      tmpA.y = pr.pos.y;
      tmpA.z = pr.pos.z;
      pr.pos.x += pr.vel.x * dt;
      pr.pos.y += pr.vel.y * dt;
      pr.pos.z += pr.vel.z * dt;
      const tw = segmentWorld(tmpA, pr.pos, this.boxes);
      let hitWorld = false;
      if (tw <= 1) {
        const k = Math.max(0, tw - 0.02);
        pr.pos.x = tmpA.x + (pr.pos.x - tmpA.x) * k;
        pr.pos.y = tmpA.y + (pr.pos.y - tmpA.y) * k;
        pr.pos.z = tmpA.z + (pr.pos.z - tmpA.z) * k;
        hitWorld = true;
      }
      let done = false;
      // 動いた区間の中ほどと終点で当たりを見る
      for (let s = 1; s <= 2 && !done; s++) {
        const f = s / 2;
        const x = tmpA.x + (pr.pos.x - tmpA.x) * f;
        const y = tmpA.y + (pr.pos.y - tmpA.y) * f;
        const z = tmpA.z + (pr.pos.z - tmpA.z) * f;
        if (pr.owner === 1) {
          if (!p.alive) break;
          const rr = pr.radius + PLAYER_R + 0.06;
          const dx = x - p.pos.x;
          const dz = z - p.pos.z;
          if (dx * dx + dz * dz < rr * rr && y > p.pos.y - pr.radius && y < p.pos.y + PLAYER_H + pr.radius) {
            if (p.invuln > 0) continue;
            pr.pos.x = x;
            pr.pos.y = y;
            pr.pos.z = z;
            if (pr.splash > 0) this.projectileExplode(pr);
            else this.damagePlayer(pr.damage, tmpA, true);
            this.emit({ t: 'impact', x, y, z, owner: 1 });
            pr.alive = false;
            done = true;
          }
        } else {
          for (let j = 0; j < this.enemies.length; j++) {
            const e = this.enemies[j];
            if (!e.alive) continue;
            const rr = pr.radius + e.def.bodyR;
            const dx = x - e.pos.x;
            const dy = y - (e.pos.y + e.def.bodyY);
            const dz = z - e.pos.z;
            if (dx * dx + dy * dy + dz * dz < rr * rr) {
              pr.pos.x = x;
              pr.pos.y = y;
              pr.pos.z = z;
              const l = Math.hypot(pr.vel.x, pr.vel.z) || 1;
              this.damageEnemy(e, pr.damage, false, x, y, z, pr.vel.x / l, pr.vel.z / l, 4);
              this.projectileExplode(pr);
              pr.alive = false;
              done = true;
              break;
            }
          }
        }
      }
      if (!done && hitWorld) {
        pr.alive = false;
        if (pr.splash > 0) this.projectileExplode(pr);
        else this.emit({ t: 'impact', x: pr.pos.x, y: pr.pos.y, z: pr.pos.z, owner: pr.owner });
      }
    }
    let n = 0;
    for (let i = 0; i < list.length; i++) if (list[i].alive) list[n++] = list[i];
    list.length = n;
  }

  private projectileExplode(pr: Projectile): void {
    if (pr.splash <= 0) return;
    if (pr.owner === 0) this.explode(pr.pos.x, pr.pos.y, pr.pos.z, pr.splash, pr.splashDamage, 18, true);
    else this.explode(pr.pos.x, pr.pos.y, pr.pos.z, pr.splash, 0, pr.splashDamage, false);
  }

  /** 誘導: 進む向きに近い敵へ、少しずつ曲がる */
  private steer(pr: Projectile, dt: number): void {
    const sp = Math.hypot(pr.vel.x, pr.vel.y, pr.vel.z) || 1;
    let best: Enemy | null = null;
    let bestDot = 0.75;
    for (const e of this.enemies) {
      if (!e.alive) continue;
      const dx = e.pos.x - pr.pos.x;
      const dy = e.pos.y + e.def.bodyY - pr.pos.y;
      const dz = e.pos.z - pr.pos.z;
      const d = Math.hypot(dx, dy, dz) || 1;
      if (d > 40) continue;
      const dot = (dx * pr.vel.x + dy * pr.vel.y + dz * pr.vel.z) / (d * sp);
      if (dot > bestDot) {
        bestDot = dot;
        best = e;
      }
    }
    if (!best) return;
    const dx = best.pos.x - pr.pos.x;
    const dy = best.pos.y + best.def.bodyY - pr.pos.y;
    const dz = best.pos.z - pr.pos.z;
    const d = Math.hypot(dx, dy, dz) || 1;
    const k = Math.min(1, 5 * dt);
    pr.vel.x += ((dx / d) * sp - pr.vel.x) * k;
    pr.vel.y += ((dy / d) * sp - pr.vel.y) * k;
    pr.vel.z += ((dz / d) * sp - pr.vel.z) * k;
    const s2 = Math.hypot(pr.vel.x, pr.vel.y, pr.vel.z) || 1;
    pr.vel.x *= sp / s2;
    pr.vel.y *= sp / s2;
    pr.vel.z *= sp / s2;
  }

  // ------------------------------------------------------------------ オーブ
  addPickup(kind: Pickup['kind'], x: number, y: number, z: number, amount: number): void {
    const a = this.rng.next() * Math.PI * 2;
    const s = this.rng.range(1.5, 3.5);
    this.pickups.push({ id: this.nextId++, kind, pos: v3(x, Math.max(0.4, y), z), vel: v3(Math.cos(a) * s, this.rng.range(3, 6), Math.sin(a) * s), life: 16, alive: true, amount });
  }

  private stepPickups(dt: number): void {
    const p = this.player;
    const m = this.mods;
    const list = this.pickups;
    const vacuum = this.phase === 'clear';
    for (let i = 0; i < list.length; i++) {
      const k = list[i];
      k.life -= dt;
      if (k.life <= 0) {
        k.alive = false;
        continue;
      }
      const dx = p.pos.x - k.pos.x;
      const dy = p.pos.y + 0.9 - k.pos.y;
      const dz = p.pos.z - k.pos.z;
      const d = Math.hypot(dx, dy, dz) || 0.001;
      const want = k.kind === 'energy' || p.hp < m.maxHp;
      if (want && (d < 5.5 * m.magnet || vacuum)) {
        const pull = vacuum ? 30 : 18;
        k.vel.x = damp(k.vel.x, (dx / d) * pull, 8, dt);
        k.vel.y = damp(k.vel.y, (dy / d) * pull, 8, dt);
        k.vel.z = damp(k.vel.z, (dz / d) * pull, 8, dt);
      } else {
        k.vel.y -= 14 * dt;
        k.vel.x = damp(k.vel.x, 0, 2, dt);
        k.vel.z = damp(k.vel.z, 0, 2, dt);
      }
      k.pos.x = clamp(k.pos.x + k.vel.x * dt, -this.level.half + 0.5, this.level.half - 0.5);
      k.pos.y += k.vel.y * dt;
      k.pos.z = clamp(k.pos.z + k.vel.z * dt, -this.level.half + 0.5, this.level.half - 0.5);
      const g = groundHeight(k.pos.x, k.pos.z, k.pos.y, this.boxes) + 0.45;
      if (k.pos.y < g) {
        k.pos.y = g;
        if (k.vel.y < 0) k.vel.y *= -0.35;
      }
      if (want && d < 1.3 && p.alive) {
        k.alive = false;
        if (k.kind === 'health') p.hp = Math.min(m.maxHp, p.hp + k.amount);
        else if (p.odT <= 0) p.od = Math.min(100, p.od + k.amount);
        this.emit({ t: 'pickup', kind: k.kind });
      }
    }
    let n = 0;
    for (let i = 0; i < list.length; i++) if (list[i].alive) list[n++] = list[i];
    list.length = n;
  }

  // ------------------------------------------------------------------ ウェーブ
  private stepWave(dtw: number, dt: number): void {
    if (this.phase === 'countdown') {
      this.phaseT -= dt;
      const c = Math.ceil(this.phaseT);
      if (c !== this.lastCountdown && c >= 1 && c <= 3) this.emit({ t: 'countdown', n: c });
      this.lastCountdown = c;
      if (this.phaseT <= 0) this.beginWave();
    } else if (this.phase === 'fight') {
      this.waveElapsed += dtw;
      const cap = aliveCap(this.waveN);
      while (this.queue.length && this.queue[0].at <= this.waveElapsed && this.aliveCount < cap) {
        this.spawnEnemy(this.queue.shift()!.kind);
      }
      // 出番を待つ敵がいても、場に誰もいなければ早めに出す
      if (this.queue.length && this.aliveCount === 0 && this.queue[0].at > this.waveElapsed + 1) this.waveElapsed = this.queue[0].at - 1;
      if (!this.queue.length && this.aliveCount === 0) {
        this.phase = 'clear';
        this.phaseT = 2.6;
        const perfect = this.waveDamageTaken <= 0;
        const bonus = Math.round(350 * this.waveN * this.diff.score * (perfect ? 1.5 : 1));
        this.score += bonus;
        for (const pr of this.projectiles) if (pr.owner === 1) pr.alive = false;
        this.emit({ t: 'clear', n: this.waveN, bonus, perfect });
        for (const id of WEAPON_ORDER) {
          const s = this.player.weapons[id];
          if (!s.unlocked && WEAPONS[id].unlockAfterWave <= this.waveN) {
            s.unlocked = true;
            s.ammo = this.magOf(id);
            this.emit({ t: 'unlock', weapon: id });
          }
        }
        this.player.shield = this.mods.maxShield;
      }
    } else if (this.phase === 'clear') {
      this.phaseT -= dt;
      if (this.phaseT <= 0) {
        this.offer = offerUpgrades(this.taken, this.waveN, this.rng);
        if (this.offer.length) {
          this.phase = 'choose';
          this.emit({ t: 'offer' });
        } else {
          this.phase = 'countdown';
          this.phaseT = 3.2;
          this.lastCountdown = 4;
        }
      }
    }
  }

  private beginWave(): void {
    this.waveN++;
    this.phase = 'fight';
    this.waveElapsed = 0;
    this.waveDamageTaken = 0;
    this.queue = planWave(this.waveN, this.rng);
    this.emit({ t: 'wave', n: this.waveN, boss: isBossWave(this.waveN) });
  }

  /** 強化カードを選ぶ（choose のときだけ） */
  chooseUpgrade(index: number): boolean {
    if (this.phase !== 'choose') return false;
    const u = this.offer[index];
    if (!u) return false;
    const m = this.mods;
    const p = this.player;
    u.apply(m);
    this.taken[u.id] = (this.taken[u.id] ?? 0) + 1;
    if (u.heal) p.hp = Math.min(m.maxHp, p.hp + u.heal);
    p.shield = m.maxShield;
    p.dashCharges = m.dashCharges;
    for (const id of WEAPON_ORDER) {
      const s = p.weapons[id];
      s.ammo = this.magOf(id);
      s.reloadT = 0;
    }
    this.offer = [];
    this.phase = 'countdown';
    this.phaseT = 3.2;
    this.lastCountdown = 4;
    return true;
  }
}
