/** 箱（AABB）だけの世界での移動・レイキャスト。プレイヤー・敵・弾が共通で使う。 */
import { STEP_UP, type Box } from './level.ts';
import type { Vec3 } from './math.ts';

const EPS = 1e-4;

export type MoveResult = { onGround: boolean; hitCeiling: boolean; hitWall: boolean; stepped: number };
export const newMoveResult = (): MoveResult => ({ onGround: false, hitCeiling: false, hitWall: false, stepped: 0 });

function overlaps(pos: Vec3, r: number, h: number, b: Box): boolean {
  return pos.x + r > b.min.x && pos.x - r < b.max.x && pos.y + h > b.min.y && pos.y < b.max.y && pos.z + r > b.min.z && pos.z - r < b.max.z;
}

function firstOverlap(pos: Vec3, r: number, h: number, boxes: readonly Box[]): Box | null {
  for (let i = 0; i < boxes.length; i++) if (overlaps(pos, r, h, boxes[i])) return boxes[i];
  return null;
}

/** 足もとを支えている面の高さ（足より上にある面は数えない） */
export function supportHeight(pos: Vec3, r: number, boxes: readonly Box[]): number {
  let top = 0;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (b.max.y <= pos.y + EPS && b.max.y > top && pos.x + r > b.min.x && pos.x - r < b.max.x && pos.z + r > b.min.z && pos.z - r < b.max.z) top = b.max.y;
  }
  return top;
}

/**
 * 縦長の箱（半幅 r・高さ h。pos は足もと）を速度 vel で dt だけ動かす。
 * 壁では止まり、低い段差（STEP_UP 以下）は上がる。地面にいたなら、下りの段差にも吸いつく。
 */
export function moveBody(pos: Vec3, vel: Vec3, dt: number, r: number, h: number, boxes: readonly Box[], wasGrounded: boolean, res: MoveResult): MoveResult {
  res.onGround = false;
  res.hitCeiling = false;
  res.hitWall = false;
  res.stepped = 0;
  const y0 = pos.y;

  for (let axis = 0; axis < 2; axis++) {
    const d = (axis === 0 ? vel.x : vel.z) * dt;
    if (d === 0) continue;
    if (axis === 0) pos.x += d;
    else pos.z += d;
    for (let iter = 0; iter < 6; iter++) {
      const b = firstOverlap(pos, r, h, boxes);
      if (!b) break;
      const rise = b.max.y - pos.y;
      if (rise > 0 && rise <= STEP_UP && (wasGrounded || vel.y <= 0)) {
        const saved = pos.y;
        pos.y = b.max.y;
        const blocker = firstOverlap(pos, r, h, boxes);
        if (!blocker || (blocker.max.y - pos.y > 0 && blocker.max.y - pos.y <= STEP_UP)) continue;
        pos.y = saved;
      }
      if (axis === 0) {
        pos.x = d > 0 ? b.min.x - r - EPS : b.max.x + r + EPS;
        vel.x = 0;
      } else {
        pos.z = d > 0 ? b.min.z - r - EPS : b.max.z + r + EPS;
        vel.z = 0;
      }
      res.hitWall = true;
    }
  }
  res.stepped = pos.y - y0;

  const dy = vel.y * dt;
  pos.y += dy;
  if (pos.y <= 0) {
    pos.y = 0;
    if (vel.y < 0) vel.y = 0;
    res.onGround = true;
  }
  for (let iter = 0; iter < 4; iter++) {
    const b = firstOverlap(pos, r, h, boxes);
    if (!b) break;
    if (dy <= 0 && b.max.y - pos.y <= -dy + STEP_UP + 0.05) {
      pos.y = b.max.y;
      if (vel.y < 0) vel.y = 0;
      res.onGround = true;
    } else if (dy > 0 && pos.y + h - b.min.y <= dy + 0.05) {
      pos.y = b.min.y - h - EPS;
      vel.y = 0;
      res.hitCeiling = true;
    } else {
      // めり込み（まれ）: いちばん浅い向きへ水平に押し出す
      const px = Math.min(pos.x + r - b.min.x, b.max.x - (pos.x - r));
      const pz = Math.min(pos.z + r - b.min.z, b.max.z - (pos.z - r));
      if (px < pz) pos.x += pos.x < (b.min.x + b.max.x) / 2 ? -px - EPS : px + EPS;
      else pos.z += pos.z < (b.min.z + b.max.z) / 2 ? -pz - EPS : pz + EPS;
    }
  }
  // 下りの段差・階段では宙に浮かせない
  if (!res.onGround && wasGrounded && vel.y <= 0) {
    const s = supportHeight(pos, r, boxes);
    if (pos.y - s <= STEP_UP) {
      pos.y = s;
      vel.y = 0;
      res.onGround = true;
    }
  }
  return res;
}

/** レイと箱（スラブ法）。当たるまでの距離。当たらなければ Infinity */
export function rayBox(ox: number, oy: number, oz: number, dx: number, dy: number, dz: number, b: Box): number {
  let tmin = 0;
  let tmax = Infinity;
  // x
  if (Math.abs(dx) < 1e-9) {
    if (ox < b.min.x || ox > b.max.x) return Infinity;
  } else {
    const inv = 1 / dx;
    let t1 = (b.min.x - ox) * inv;
    let t2 = (b.max.x - ox) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return Infinity;
  }
  if (Math.abs(dy) < 1e-9) {
    if (oy < b.min.y || oy > b.max.y) return Infinity;
  } else {
    const inv = 1 / dy;
    let t1 = (b.min.y - oy) * inv;
    let t2 = (b.max.y - oy) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return Infinity;
  }
  if (Math.abs(dz) < 1e-9) {
    if (oz < b.min.z || oz > b.max.z) return Infinity;
  } else {
    const inv = 1 / dz;
    let t1 = (b.min.z - oz) * inv;
    let t2 = (b.max.z - oz) * inv;
    if (t1 > t2) [t1, t2] = [t2, t1];
    if (t1 > tmin) tmin = t1;
    if (t2 < tmax) tmax = t2;
    if (tmin > tmax) return Infinity;
  }
  return tmin;
}

/** レイが世界（箱と床）に当たるまでの距離。maxT より遠ければ maxT */
export function raycastWorld(o: Vec3, d: Vec3, maxT: number, boxes: readonly Box[]): number {
  let best = maxT;
  if (d.y < -1e-9) {
    const t = -o.y / d.y;
    if (t >= 0 && t < best) best = t;
  }
  for (let i = 0; i < boxes.length; i++) {
    const t = rayBox(o.x, o.y, o.z, d.x, d.y, d.z, boxes[i]);
    if (t < best) best = t;
  }
  return best;
}

/** レイと球。手前の交点までの距離（中にいるときは 0）。当たらなければ Infinity */
export function raySphere(o: Vec3, d: Vec3, cx: number, cy: number, cz: number, r: number): number {
  const mx = o.x - cx;
  const my = o.y - cy;
  const mz = o.z - cz;
  const b = mx * d.x + my * d.y + mz * d.z;
  const c = mx * mx + my * my + mz * mz - r * r;
  if (c <= 0) return 0;
  if (b > 0) return Infinity;
  const disc = b * b - c;
  if (disc < 0) return Infinity;
  return -b - Math.sqrt(disc);
}

const tmpD = { x: 0, y: 0, z: 0 };
/** a から b が見通せるか（間に箱がない） */
export function losClear(a: Vec3, b: Vec3, boxes: readonly Box[]): boolean {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-6) return true;
  tmpD.x = dx / len;
  tmpD.y = dy / len;
  tmpD.z = dz / len;
  for (let i = 0; i < boxes.length; i++) {
    if (rayBox(a.x, a.y, a.z, tmpD.x, tmpD.y, tmpD.z, boxes[i]) < len - 0.05) return false;
  }
  return true;
}

/** 点 (x, z) の真下にある、いちばん高い面（y + STEP_UP より上の面は数えない）。床は 0 */
export function groundHeight(x: number, z: number, y: number, boxes: readonly Box[]): number {
  let top = 0;
  const limit = y + STEP_UP;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (b.max.y > top && b.max.y <= limit && x >= b.min.x && x <= b.max.x && z >= b.min.z && z <= b.max.z) top = b.max.y;
  }
  return top;
}

/** 円（半径 r）を、高さ y0〜y1 にかかる箱から水平に押し出す。押し出したら true */
export function pushOutXZ(pos: Vec3, r: number, y0: number, y1: number, boxes: readonly Box[]): boolean {
  let hit = false;
  for (let i = 0; i < boxes.length; i++) {
    const b = boxes[i];
    if (b.max.y <= y0 || b.min.y >= y1) continue;
    const nx = pos.x < b.min.x ? b.min.x : pos.x > b.max.x ? b.max.x : pos.x;
    const nz = pos.z < b.min.z ? b.min.z : pos.z > b.max.z ? b.max.z : pos.z;
    const dx = pos.x - nx;
    const dz = pos.z - nz;
    const d2 = dx * dx + dz * dz;
    if (d2 >= r * r) continue;
    hit = true;
    if (d2 > 1e-8) {
      const d = Math.sqrt(d2);
      pos.x = nx + (dx / d) * (r + EPS);
      pos.z = nz + (dz / d) * (r + EPS);
    } else {
      // 中心が箱の中: いちばん近い面へ
      const l = pos.x - b.min.x;
      const rr = b.max.x - pos.x;
      const n = pos.z - b.min.z;
      const f = b.max.z - pos.z;
      const m = Math.min(l, rr, n, f);
      if (m === l) pos.x = b.min.x - r - EPS;
      else if (m === rr) pos.x = b.max.x + r + EPS;
      else if (m === n) pos.z = b.min.z - r - EPS;
      else pos.z = b.max.z + r + EPS;
    }
  }
  return hit;
}

/** 線分 a→b が箱に当たる位置（0〜1）。当たらなければ 1 より大きい値 */
export function segmentWorld(a: Vec3, b: Vec3, boxes: readonly Box[]): number {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const dz = b.z - a.z;
  let best = 2;
  if (dy < 0 && b.y <= 0) {
    const t = a.y / -dy;
    if (t >= 0 && t <= 1) best = t;
  }
  for (let i = 0; i < boxes.length; i++) {
    const t = rayBox(a.x, a.y, a.z, dx, dy, dz, boxes[i]);
    if (t <= 1 && t < best) best = t;
  }
  return best;
}
