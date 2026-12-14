/** 敵の動き。どの攻撃にも「予告」（光る・鳴る）を入れて、見てからよけられるようにしている。 */
import { groundHeight, losClear, pushOutXZ, raySphere, raycastWorld } from './collide.ts';
import { STEP_UP } from './level.ts';
import { TAU, angleDiff, clamp, damp, v3, yawTo } from './math.ts';
import { PLAYER_R, type Enemy, type World } from './world.ts';

const GRAV = 22;
const nav = { x: 0, z: 0 };
const tmpO = v3();
const tmpD = v3();
const tmpT = v3();

export const SNIPER_LOCK = 1.15;
export const SNIPER_FIRE = 1.55;
export const BOSS_LASER_TELL = 1.3;
export const BOSS_LASER_TIME = 5;

export function stepEnemy(w: World, e: Enemy, dt: number): void {
  switch (e.kind) {
    case 'drone':
      drone(w, e, dt);
      break;
    case 'crawler':
      crawler(w, e, dt);
      break;
    case 'gunner':
      gunner(w, e, dt);
      break;
    case 'bomber':
      bomber(w, e, dt);
      break;
    case 'sniper':
      sniper(w, e, dt);
      break;
    case 'tank':
      tank(w, e, dt);
      break;
    case 'boss':
      boss(w, e, dt);
      break;
  }
}

function face(e: Enemy, yaw: number, rate: number, dt: number): void {
  e.yaw += angleDiff(yaw, e.yaw) * (1 - Math.exp(-rate * dt));
}

/** 地上の敵を、望む速度 (vx, vz) に向けて動かす（段差を上がり、壁では滑る） */
function groundMove(w: World, e: Enemy, vx: number, vz: number, dt: number, accel = 9): void {
  e.vel.x = damp(e.vel.x, vx, accel, dt);
  e.vel.z = damp(e.vel.z, vz, accel, dt);
  e.pos.x += e.vel.x * dt;
  e.pos.z += e.vel.z * dt;
  const lim = w.level.half - e.def.radius;
  e.pos.x = clamp(e.pos.x, -lim, lim);
  e.pos.z = clamp(e.pos.z, -lim, lim);
  pushOutXZ(e.pos, e.def.radius * 0.8, e.pos.y + STEP_UP + 0.05, e.pos.y + 1.7, w.boxes);
  const g = groundHeight(e.pos.x, e.pos.z, e.pos.y, w.boxes);
  if (e.pos.y > g + 0.02 || e.vel.y > 0) {
    e.vel.y -= GRAV * dt;
    e.pos.y += e.vel.y * dt;
    if (e.pos.y <= g) {
      e.pos.y = g;
      e.vel.y = 0;
      e.onGround = true;
    } else e.onGround = false;
  } else {
    e.pos.y = g;
    e.vel.y = 0;
    e.onGround = true;
  }
}

/** 空を飛ぶ敵を動かす（柱や高台にめり込まない・床に近づきすぎない） */
function flyMove(w: World, e: Enemy, vx: number, vy: number, vz: number, dt: number, accel = 2.6): void {
  e.vel.x = damp(e.vel.x, vx, accel, dt);
  e.vel.y = damp(e.vel.y, vy, accel, dt);
  e.vel.z = damp(e.vel.z, vz, accel, dt);
  e.pos.x += e.vel.x * dt;
  e.pos.y += e.vel.y * dt;
  e.pos.z += e.vel.z * dt;
  const lim = w.level.half - e.def.radius - 0.5;
  e.pos.x = clamp(e.pos.x, -lim, lim);
  e.pos.z = clamp(e.pos.z, -lim, lim);
  pushOutXZ(e.pos, e.def.radius, e.pos.y - 0.6, e.pos.y + 0.6, w.boxes);
  const g = groundHeight(e.pos.x, e.pos.z, e.pos.y, w.boxes);
  if (e.pos.y < g + 1) {
    e.pos.y = g + 1;
    if (e.vel.y < 0) e.vel.y = 0;
  }
  if (e.pos.y > 16) e.pos.y = 16;
}

/** プレイヤーへ向かう向き（経路探索つき） */
function chase(w: World, e: Enemy): { x: number; z: number } {
  const p = w.player;
  const dx = p.pos.x - e.pos.x;
  const dz = p.pos.z - e.pos.z;
  const d = Math.hypot(dx, dz) || 0.001;
  const sameLevel = Math.abs(p.pos.y - e.pos.y) < 1;
  if ((d < 7 && e.los && sameLevel) || d < 2 || !w.nav.dir(e.pos.x, e.pos.z, nav)) {
    nav.x = dx / d;
    nav.z = dz / d;
  }
  return nav;
}

/** プレイヤーの少し先を狙って弾を撃つ */
function shoot(w: World, e: Enemy, x: number, y: number, z: number, speed: number, dmg: number, lead: number, spread: number, kind: 'bolt' | 'rocket' = 'bolt', atFeet = false): void {
  const p = w.player;
  const d0 = Math.hypot(p.pos.x - x, p.pos.y + 1 - y, p.pos.z - z);
  const tl = (d0 / speed) * lead;
  const tx = p.pos.x + p.vel.x * tl;
  const ty = p.pos.y + (atFeet ? 0.15 : 1.05);
  const tz = p.pos.z + p.vel.z * tl;
  let dx = tx - x;
  let dy = ty - y;
  let dz = tz - z;
  const l = Math.hypot(dx, dy, dz) || 1;
  dx = dx / l + (w.rng.next() * 2 - 1) * spread;
  dy = dy / l + (w.rng.next() * 2 - 1) * spread * 0.6;
  dz = dz / l + (w.rng.next() * 2 - 1) * spread;
  const l2 = Math.hypot(dx, dy, dz) || 1;
  if (kind === 'rocket') {
    w.addProjectile({ owner: 1, kind: 'rocket', x, y, z, vx: (dx / l2) * speed, vy: (dy / l2) * speed, vz: (dz / l2) * speed, radius: 0.3, damage: 0, splash: 3.4, splashDamage: dmg, life: 6, color: e.def.color });
  } else {
    w.addProjectile({ owner: 1, kind: 'bolt', x, y, z, vx: (dx / l2) * speed, vy: (dy / l2) * speed, vz: (dz / l2) * speed, radius: 0.22, damage: dmg, life: 5, color: e.def.color });
  }
  w.emit({ t: 'eshot', kind: e.kind, x, y, z });
}

// ------------------------------------------------------------------ ドローン
function drone(w: World, e: Enemy, dt: number): void {
  const p = w.player;
  const dx = p.pos.x - e.pos.x;
  const dz = p.pos.z - e.pos.z;
  const d = Math.hypot(dx, dz) || 0.001;
  const R = 10 + e.seed * 7;
  const ang = Math.atan2(e.pos.z - p.pos.z, e.pos.x - p.pos.x) + e.side * 0.55;
  const tx = clamp(p.pos.x + Math.cos(ang) * R, -32, 32);
  const tz = clamp(p.pos.z + Math.sin(ang) * R, -32, 32);
  const ty = clamp(p.pos.y + 3.2 + Math.sin(w.time * 0.8 + e.seed * 20) * 1.5, 2.6, 11);
  let vx = tx - e.pos.x;
  let vy = ty - e.pos.y;
  let vz = tz - e.pos.z;
  const l = Math.hypot(vx, vy, vz) || 1;
  const sp = e.def.speed * Math.min(1, l / 3) * (e.state === 1 ? 0.35 : 1);
  vx = (vx / l) * sp;
  vy = (vy / l) * sp;
  vz = (vz / l) * sp;
  flyMove(w, e, vx, vy, vz, dt);
  face(e, yawTo(e.pos, p.pos), 8, dt);
  if (w.rng.chance(dt * 0.18)) e.side = -e.side;

  e.cd -= dt;
  if (e.state === 0) {
    e.tell = damp(e.tell, 0, 8, dt);
    if (e.cd <= 0 && e.los && d < 36) {
      e.state = 1;
      e.t = 0.42;
      w.emit({ t: 'tell', id: e.id, kind: e.kind, what: 'aim', x: e.pos.x, y: e.pos.y, z: e.pos.z });
    }
  } else {
    e.tell = Math.min(1, e.tell + dt / 0.42);
    e.t -= dt;
    if (e.t <= 0) {
      const fx = -Math.sin(e.yaw) * 0.7;
      const fz = -Math.cos(e.yaw) * 0.7;
      shoot(w, e, e.pos.x + fx, e.pos.y - 0.1, e.pos.z + fz, 21, 8 * e.dmgScale, 0.55, 0.03);
      e.state = 0;
      e.cd = w.rng.range(1.8, 2.8);
    }
  }
}

// ------------------------------------------------------------------ クローラー
function crawler(w: World, e: Enemy, dt: number): void {
  const p = w.player;
  const dx = p.pos.x - e.pos.x;
  const dz = p.pos.z - e.pos.z;
  const dy = p.pos.y - e.pos.y;
  const d = Math.hypot(dx, dz) || 0.001;
  e.cd -= dt;
  e.cd2 -= dt;
  if (e.state === 0) {
    e.tell = damp(e.tell, 0, 8, dt);
    const dir = chase(w, e);
    const sp = e.def.speed * (e.stagger > 0 ? 0.35 : 1);
    groundMove(w, e, dir.x * sp, dir.z * sp, dt);
    face(e, Math.atan2(-dir.x, -dir.z), 10, dt);
    if (d < 1.9 && Math.abs(dy) < 1.6 && e.cd <= 0) {
      e.state = 1;
      e.t = 0.3;
    } else if (e.cd2 <= 0 && d > 4.5 && d < 10.5 && e.onGround && e.los && dy < 4) {
      // 飛びかかり
      const T = clamp(d / 11, 0.48, 0.9);
      e.vel.x = dx / T;
      e.vel.z = dz / T;
      e.vel.y = Math.min(13, (dy + 0.4 + 0.5 * GRAV * T * T) / T);
      e.state = 2;
      e.burst = 0;
      e.onGround = false;
      e.cd2 = w.rng.range(4, 7);
      w.emit({ t: 'tell', id: e.id, kind: e.kind, what: 'leap', x: e.pos.x, y: e.pos.y, z: e.pos.z });
    }
  } else if (e.state === 1) {
    // かみつきの予備動作
    e.tell = Math.min(1, e.tell + dt / 0.3);
    groundMove(w, e, 0, 0, dt, 14);
    face(e, yawTo(e.pos, p.pos), 14, dt);
    e.t -= dt;
    if (e.t <= 0) {
      if (d < 2.4 && Math.abs(dy) < 1.9) w.damagePlayer(11 * e.dmgScale, e.pos);
      w.emit({ t: 'melee', id: e.id });
      e.state = 3;
      e.t = 0.5;
      e.cd = 0.5;
    }
  } else if (e.state === 2) {
    // 空中
    e.tell = 1;
    e.vel.y -= GRAV * dt;
    e.pos.x += e.vel.x * dt;
    e.pos.y += e.vel.y * dt;
    e.pos.z += e.vel.z * dt;
    const lim = w.level.half - e.def.radius;
    e.pos.x = clamp(e.pos.x, -lim, lim);
    e.pos.z = clamp(e.pos.z, -lim, lim);
    if (pushOutXZ(e.pos, e.def.radius * 0.8, e.pos.y + 0.3, e.pos.y + 1.2, w.boxes)) {
      e.vel.x *= 0.3;
      e.vel.z *= 0.3;
    }
    if (!e.burst && Math.hypot(dx, dy + 0.9 - 0.5, dz) < 1.35) {
      e.burst = 1;
      w.damagePlayer(12 * e.dmgScale, e.pos);
      w.emit({ t: 'melee', id: e.id });
    }
    const g = groundHeight(e.pos.x, e.pos.z, e.pos.y, w.boxes);
    if (e.pos.y <= g && e.vel.y <= 0) {
      e.pos.y = g;
      e.vel.y = 0;
      e.vel.x *= 0.3;
      e.vel.z *= 0.3;
      e.onGround = true;
      e.state = 3;
      e.t = 0.35;
    }
  } else {
    e.tell = damp(e.tell, 0, 8, dt);
    groundMove(w, e, 0, 0, dt, 8);
    e.t -= dt;
    if (e.t <= 0) e.state = 0;
  }
}

// ------------------------------------------------------------------ ガンナー
function gunner(w: World, e: Enemy, dt: number): void {
  const p = w.player;
  const dx = p.pos.x - e.pos.x;
  const dz = p.pos.z - e.pos.z;
  const d = Math.hypot(dx, dz) || 0.001;
  let vx = 0;
  let vz = 0;
  const sp = e.def.speed * (e.stagger > 0 ? 0.4 : 1);
  if (e.state === 0) {
    if (d > 22 || !e.los) {
      const dir = chase(w, e);
      vx = dir.x * sp;
      vz = dir.z * sp;
    } else if (d < 9) {
      vx = (-dx / d) * sp * 0.9;
      vz = (-dz / d) * sp * 0.9;
    } else {
      // 横へ動きつづける
      vx = (-dz / d) * e.side * sp * 0.75;
      vz = (dx / d) * e.side * sp * 0.75;
    }
    e.cd2 -= dt;
    if (e.cd2 <= 0) {
      e.side = -e.side;
      e.cd2 = w.rng.range(1.4, 3.2);
    }
  }
  const bx = e.pos.x;
  const bz = e.pos.z;
  groundMove(w, e, vx, vz, dt);
  if (e.state === 0 && Math.hypot(e.pos.x - bx, e.pos.z - bz) < Math.hypot(vx, vz) * dt * 0.3) e.cd2 = Math.min(e.cd2, 0.2);
  face(e, yawTo(e.pos, p.pos), 7, dt);

  e.cd -= dt;
  if (e.state === 0) {
    e.tell = damp(e.tell, 0, 8, dt);
    if (e.cd <= 0 && e.los && d < 34) {
      e.state = 1;
      e.t = 0.5;
      w.emit({ t: 'tell', id: e.id, kind: e.kind, what: 'aim', x: e.pos.x, y: e.pos.y + 1.5, z: e.pos.z });
    }
  } else if (e.state === 1) {
    e.tell = Math.min(1, e.tell + dt / 0.5);
    e.t -= dt;
    if (e.t <= 0) {
      e.state = 2;
      e.burst = 3;
      e.t = 0;
    }
  } else {
    e.t -= dt;
    if (e.t <= 0) {
      const rx = Math.cos(e.yaw) * 0.45;
      const rz = -Math.sin(e.yaw) * 0.45;
      const fx = -Math.sin(e.yaw) * 0.8;
      const fz = -Math.cos(e.yaw) * 0.8;
      shoot(w, e, e.pos.x + rx + fx, e.pos.y + 1.45, e.pos.z + rz + fz, 30, 7 * e.dmgScale, 0.6, 0.035);
      e.burst--;
      e.t = 0.14;
      if (e.burst <= 0) {
        e.state = 0;
        e.cd = w.rng.range(2.1, 3);
      }
    }
  }
}

// ------------------------------------------------------------------ ボマー
function bomber(w: World, e: Enemy, dt: number): void {
  const p = w.player;
  const dx = p.pos.x - e.pos.x;
  const dy = p.pos.y + 1 - e.pos.y;
  const dz = p.pos.z - e.pos.z;
  const d = Math.hypot(dx, dy, dz) || 0.001;
  if (e.state === 0) {
    const weave = Math.sin(w.time * 3 + e.seed * 30) * 2.4;
    const sp = e.def.speed;
    const hx = -dz / (Math.hypot(dx, dz) || 1);
    const hz = dx / (Math.hypot(dx, dz) || 1);
    flyMove(w, e, (dx / d) * sp + hx * weave, (dy / d) * sp, (dz / d) * sp + hz * weave, dt, 3.2);
    e.tell = 0.25 + 0.25 * Math.sin(w.time * 6 + e.seed * 9);
    if (d < 2.6) {
      e.state = 1;
      e.t = 0.55;
      w.emit({ t: 'tell', id: e.id, kind: e.kind, what: 'beep', x: e.pos.x, y: e.pos.y, z: e.pos.z });
    }
  } else {
    flyMove(w, e, (dx / d) * 1.5, (dy / d) * 1.5, (dz / d) * 1.5, dt, 6);
    e.tell = 1;
    e.t -= dt;
    if (e.t <= 0) w.killEnemy(e, 0, 0, false);
  }
  e.yaw += dt * 3;
}

// ------------------------------------------------------------------ スナイパー
function sniper(w: World, e: Enemy, dt: number): void {
  const p = w.player;
  const dx = p.pos.x - e.pos.x;
  const dz = p.pos.z - e.pos.z;
  const d = Math.hypot(dx, dz) || 0.001;
  groundMove(w, e, 0, 0, dt, 6);
  face(e, yawTo(e.pos, p.pos), 6, dt);
  const mx = e.pos.x - Math.sin(e.yaw) * 0.9;
  const my = e.pos.y + 2.15;
  const mz = e.pos.z - Math.cos(e.yaw) * 0.9;
  e.cd -= dt;
  e.cd2 -= dt;
  if (e.state === 0) {
    e.tell = damp(e.tell, 0, 8, dt);
    e.aimLen = 0;
    if (d < 10 && e.cd2 <= 0) {
      // 近づかれたら、遠くへ瞬間移動する
      let best = null;
      let bd = 0;
      for (const s of w.level.groundSpawns) {
        const sd = Math.hypot(s.x - p.pos.x, s.z - p.pos.z) + w.rng.next() * 8;
        if (sd > bd) {
          bd = sd;
          best = s;
        }
      }
      if (best) {
        w.emit({ t: 'blink', x0: e.pos.x, y0: e.pos.y + 1.2, z0: e.pos.z, x1: best.x, y1: 1.2, z1: best.z });
        e.pos.x = best.x;
        e.pos.y = 0;
        e.pos.z = best.z;
        e.vel.x = e.vel.z = 0;
        e.cd2 = 6;
        e.cd = Math.max(e.cd, 1.3);
        e.losT = 0;
      }
    } else if (e.cd <= 0 && e.los) {
      e.state = 1;
      e.t = 0;
      e.burst = 0;
      e.aim.x = p.pos.x - mx;
      e.aim.y = p.pos.y + 1.05 - my;
      e.aim.z = p.pos.z - mz;
      const l = Math.hypot(e.aim.x, e.aim.y, e.aim.z) || 1;
      e.aim.x /= l;
      e.aim.y /= l;
      e.aim.z /= l;
      w.emit({ t: 'tell', id: e.id, kind: e.kind, what: 'aim', x: mx, y: my, z: mz });
    }
  } else {
    e.t += dt;
    tmpO.x = mx;
    tmpO.y = my;
    tmpO.z = mz;
    if (e.t < SNIPER_LOCK) {
      tmpT.x = p.pos.x;
      tmpT.y = p.pos.y + 1.05;
      tmpT.z = p.pos.z;
      if (!losClear(tmpO, tmpT, w.boxes)) {
        // 陰に入られたら、やり直し
        e.state = 0;
        e.cd = 0.9;
        return;
      }
      const tx = tmpT.x - mx;
      const ty = tmpT.y - my;
      const tz = tmpT.z - mz;
      const l = Math.hypot(tx, ty, tz) || 1;
      const k = 1 - Math.exp(-14 * dt);
      e.aim.x += (tx / l - e.aim.x) * k;
      e.aim.y += (ty / l - e.aim.y) * k;
      e.aim.z += (tz / l - e.aim.z) * k;
      const al = Math.hypot(e.aim.x, e.aim.y, e.aim.z) || 1;
      e.aim.x /= al;
      e.aim.y /= al;
      e.aim.z /= al;
      e.tell = 0.5 * (e.t / SNIPER_LOCK);
    } else if (!e.burst) {
      e.burst = 1;
      e.tell = 1;
      w.emit({ t: 'tell', id: e.id, kind: e.kind, what: 'lock', x: mx, y: my, z: mz });
    }
    e.aimLen = raycastWorld(tmpO, e.aim, 90, w.boxes);
    if (e.t >= SNIPER_FIRE) {
      const tb = raySphere(tmpO, e.aim, p.pos.x, p.pos.y + 1.15, p.pos.z, 0.52);
      const tl = raySphere(tmpO, e.aim, p.pos.x, p.pos.y + 0.45, p.pos.z, PLAYER_R + 0.1);
      const tp = Math.min(tb, tl);
      const hit = tp < e.aimLen && w.damagePlayer(34 * e.dmgScale, e.pos);
      const end = hit ? tp : e.aimLen;
      w.emit({ t: 'sniper', x0: mx, y0: my, z0: mz, x1: mx + e.aim.x * end, y1: my + e.aim.y * end, z1: mz + e.aim.z * end, hit });
      e.state = 0;
      e.burst = 0;
      e.cd = w.rng.range(2.8, 3.8);
      e.aimLen = 0;
    }
  }
}

// ------------------------------------------------------------------ タンク
function tank(w: World, e: Enemy, dt: number): void {
  const p = w.player;
  const dx = p.pos.x - e.pos.x;
  const dz = p.pos.z - e.pos.z;
  const d = Math.hypot(dx, dz) || 0.001;
  let vx = 0;
  let vz = 0;
  if (e.state === 0 && (d > 13 || !e.los)) {
    const dir = chase(w, e);
    vx = dir.x * e.def.speed;
    vz = dir.z * e.def.speed;
  }
  groundMove(w, e, vx, vz, dt, 4);
  face(e, yawTo(e.pos, p.pos), 2.6, dt);
  e.cd -= dt;
  e.cd2 -= dt;
  if (e.state === 0) {
    e.tell = damp(e.tell, 0, 6, dt);
    if (d < 6 && e.cd2 <= 0 && Math.abs(p.pos.y - e.pos.y) < 3) {
      e.state = 3;
      e.t = 0.8;
      w.emit({ t: 'tell', id: e.id, kind: e.kind, what: 'stomp', x: e.pos.x, y: e.pos.y, z: e.pos.z });
    } else if (e.cd <= 0 && e.los && d < 42) {
      e.state = 1;
      e.t = 0.75;
      w.emit({ t: 'tell', id: e.id, kind: e.kind, what: 'aim', x: e.pos.x, y: e.pos.y + 2.4, z: e.pos.z });
    }
  } else if (e.state === 1) {
    e.tell = Math.min(1, e.tell + dt / 0.75);
    e.t -= dt;
    if (e.t <= 0) {
      e.state = 2;
      e.burst = 3;
      e.t = 0;
    }
  } else if (e.state === 2) {
    e.t -= dt;
    if (e.t <= 0) {
      const s = e.burst % 2 === 0 ? 1 : -1;
      const rx = Math.cos(e.yaw) * 1.1 * s;
      const rz = -Math.sin(e.yaw) * 1.1 * s;
      shoot(w, e, e.pos.x + rx, e.pos.y + 2.5, e.pos.z + rz, 17, 24 * e.dmgScale, 0.65, 0.05, 'rocket', true);
      e.burst--;
      e.t = 0.3;
      if (e.burst <= 0) {
        e.state = 0;
        e.cd = w.rng.range(3.6, 4.8);
      }
    }
  } else {
    // 衝撃波: 地面を踏み鳴らす。空中にいればよけられる
    e.tell = Math.min(1, e.tell + dt / 0.8);
    e.t -= dt;
    if (e.t <= 0) {
      const R = 7.5;
      w.emit({ t: 'stomp', x: e.pos.x, y: e.pos.y, z: e.pos.z, r: R });
      if (d < R && p.pos.y - e.pos.y < 0.8 && p.pos.y - e.pos.y > -2 && w.damagePlayer(28 * e.dmgScale, e.pos)) {
        p.vel.x += (dx / d) * 9;
        p.vel.z += (dz / d) * 9;
        p.vel.y = 6.5;
        p.onGround = false;
      }
      e.state = 0;
      e.cd2 = 5.5;
      e.cd = Math.max(e.cd, 1);
    }
  }
}

// ------------------------------------------------------------------ ボス
const BOSS_SEQ = [1, 2, 3, 2, 4] as const;

function boss(w: World, e: Enemy, dt: number): void {
  const p = w.player;
  const dx = p.pos.x - e.pos.x;
  const dz = p.pos.z - e.pos.z;
  if (e.phase === 1 && e.hp < e.maxHp * 0.5) {
    e.phase = 2;
    w.emit({ t: 'boss', what: 'phase2' });
  }
  const fast = e.phase === 2;
  // 中心のまわりをゆっくり回る（レーザーのあいだは止まる）
  const orbit = Math.atan2(e.pos.z, e.pos.x) + e.side * 0.35;
  const tx = Math.cos(orbit) * 15;
  const tz = Math.sin(orbit) * 15;
  const ty = 7 + Math.sin(w.time * 0.9) * 0.8;
  const still = e.state === 3;
  let vx = tx - e.pos.x;
  let vz = tz - e.pos.z;
  const l = Math.hypot(vx, vz) || 1;
  const sp = still ? 0 : e.def.speed * (fast ? 1.4 : 1);
  vx = (vx / l) * sp;
  vz = (vz / l) * sp;
  e.vel.x = damp(e.vel.x, vx, 1.5, dt);
  e.vel.z = damp(e.vel.z, vz, 1.5, dt);
  e.pos.x += e.vel.x * dt;
  e.pos.z += e.vel.z * dt;
  e.pos.y = damp(e.pos.y, ty, 2, dt);
  face(e, yawTo(e.pos, p.pos), 2.2, dt);
  e.open = damp(e.open, e.state === 1 || e.state === 3 || e.state === 4 ? 1 : 0, 4, dt);

  if (e.state === 0) {
    e.tell = damp(e.tell, 0, 5, dt);
    e.laserOn = 0;
    e.cd -= dt;
    if (e.cd <= 0) {
      e.state = BOSS_SEQ[e.seq % BOSS_SEQ.length];
      e.seq++;
      e.t = 0;
      e.burst = 0;
      const what = e.state === 1 ? 'rings' : e.state === 2 ? 'barrage' : e.state === 3 ? 'laser' : 'summon';
      w.emit({ t: 'boss', what });
      if (e.state === 3) e.laser = Math.atan2(dz, dx) + Math.PI / 2;
    }
    return;
  }
  e.t += dt;
  const end = () => {
    e.state = 0;
    e.cd = fast ? 1.3 : 2.1;
    e.laserOn = 0;
  };
  if (e.state === 1) {
    // 床をはう弾の輪（すき間が 2 か所）。予告 0.9 秒
    e.tell = Math.min(1, e.t / 0.9);
    const rings = fast ? 5 : 3;
    const gap = fast ? 0.8 : 1;
    while (e.burst < rings && e.t >= 0.9 + e.burst * gap) {
      const N = 22;
      const g0 = w.rng.int(0, N - 1);
      const speed = fast ? 10 : 8.5;
      for (let i = 0; i < N; i++) {
        const k = (i - g0 + N) % N;
        if (k < 3 || (k >= N / 2 && k < N / 2 + 3)) continue;
        const a = (i / N) * TAU + e.burst * 0.14;
        w.addProjectile({ owner: 1, kind: 'orb', x: e.pos.x + Math.cos(a) * 2, y: 1, z: e.pos.z + Math.sin(a) * 2, vx: Math.cos(a) * speed, vy: 0, vz: Math.sin(a) * speed, radius: 0.42, damage: 13 * e.dmgScale, life: 7, color: 0xff7a45 });
      }
      w.emit({ t: 'stomp', x: e.pos.x, y: 0, z: e.pos.z, r: 5 });
      w.emit({ t: 'eshot', kind: 'boss', x: e.pos.x, y: 1, z: e.pos.z });
      e.burst++;
    }
    if (e.t >= 0.9 + rings * gap + 0.6) end();
  } else if (e.state === 2) {
    // 狙い撃ちの連射
    e.tell = Math.min(1, e.t / 0.7);
    const shots = fast ? 22 : 14;
    while (e.burst < shots && e.t >= 0.7 + e.burst * (fast ? 0.11 : 0.15)) {
      const s = e.burst % 2 === 0 ? 1 : -1;
      const rx = Math.cos(e.yaw) * 2.4 * s;
      const rz = -Math.sin(e.yaw) * 2.4 * s;
      shoot(w, e, e.pos.x + rx, e.pos.y - 0.6, e.pos.z + rz, 27, 9 * e.dmgScale, 0.75, 0.035);
      e.burst++;
    }
    if (e.burst >= shots && e.t >= 0.7 + shots * 0.15 + 0.5) end();
  } else if (e.state === 3) {
    // 床をはう回転レーザー（ジャンプで越えるか、高台へ）
    const beams = fast ? 3 : 2;
    const omega = (fast ? 0.95 : 0.72) * e.side;
    if (e.t < BOSS_LASER_TELL) {
      e.laserOn = 0.5;
      e.tell = e.t / BOSS_LASER_TELL;
      e.laser += omega * 0.25 * dt;
    } else {
      e.laserOn = 1;
      e.tell = 1;
      e.laser += omega * dt;
      if (p.laserCd <= 0 && p.pos.y < 1.25 && p.alive) {
        for (let k = 0; k < beams; k++) {
          const a = e.laser + (k * TAU) / beams;
          const ca = Math.cos(a);
          const sa = Math.sin(a);
          const along = dx * ca + dz * sa;
          const perp = Math.abs(dx * sa - dz * ca);
          if (along > 1.5 && perp < 0.7) {
            tmpD.x = e.pos.x;
            tmpD.y = 0;
            tmpD.z = e.pos.z;
            if (w.damagePlayer(22 * e.dmgScale, tmpD)) p.laserCd = 0.7;
            break;
          }
        }
      }
      if (e.t >= BOSS_LASER_TELL + BOSS_LASER_TIME) end();
    }
  } else {
    // 増援
    e.tell = Math.min(1, e.t / 1.1);
    if (e.t >= 1.1 && !e.burst) {
      e.burst = 1;
      const n = Math.min(fast ? 5 : 3, 16 - w.aliveCount);
      for (let i = 0; i < n; i++) {
        const a = (i / Math.max(1, n)) * TAU;
        tmpT.x = e.pos.x + Math.cos(a) * 4;
        tmpT.y = e.pos.y - 1;
        tmpT.z = e.pos.z + Math.sin(a) * 4;
        w.spawnEnemy(i % 3 === 2 ? 'bomber' : 'drone', tmpT);
      }
    }
    if (e.t >= 2.2) end();
  }
}

/** ボスのレーザーの本数（画面の描画と共有） */
export const bossBeams = (e: Enemy) => (e.phase === 2 ? 3 : 2);
