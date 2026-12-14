/**
 * アリーナ「軌道砦」の形。軸にそろった箱（AABB）だけで作り、当たり判定・経路探索・描画が同じデータを使う。
 * 床は y=0 の平面。中心に炉心、四方の壁ぎわに高台（階段つき）、四隅に柱、低い遮蔽、ジャンプ台。
 */
import { v3, type Vec3 } from './math.ts';

export type BoxKind = 'bound' | 'core' | 'dais' | 'pillar' | 'platform' | 'step' | 'cover';
export type Box = { min: Vec3; max: Vec3; kind: BoxKind };
export type JumpPad = { x: number; z: number; r: number; vx: number; vy: number; vz: number };

export type Level = {
  /** アリーナの半分の幅（壁は ±half） */
  half: number;
  boxes: Box[];
  pads: JumpPad[];
  groundSpawns: Vec3[];
  playerStart: Vec3;
};

export const ARENA_HALF = 36;
export const STEP_UP = 0.5;
export const PLATFORM_TOP = 2.4;

const box = (x0: number, x1: number, y0: number, y1: number, z0: number, z1: number, kind: BoxKind): Box => ({
  min: v3(Math.min(x0, x1), y0, Math.min(z0, z1)),
  max: v3(Math.max(x0, x1), y1, Math.max(z0, z1)),
  kind,
});

/** 上から見て 90° × k だけ回す（4 回対称の配置に使う） */
export function rot(k: number, x: number, z: number): [number, number] {
  let rx = x;
  let rz = z;
  for (let i = 0; i < (((k % 4) + 4) % 4); i++) [rx, rz] = [-rz, rx];
  return [rx, rz];
}

function rotBox(k: number, b: Box): Box {
  const [ax, az] = rot(k, b.min.x, b.min.z);
  const [bx, bz] = rot(k, b.max.x, b.max.z);
  return box(ax, bx, b.min.y, b.max.y, az, bz, b.kind);
}

export function buildLevel(): Level {
  const H = ARENA_HALF;
  const boxes: Box[] = [];

  // 外周の壁（見た目はエネルギーの障壁。高さは十分に取り、空を飛ぶ敵も外へ出ない）
  boxes.push(box(-H - 4, H + 4, -2, 40, -H - 4, -H, 'bound'));
  boxes.push(box(-H - 4, H + 4, -2, 40, H, H + 4, 'bound'));
  boxes.push(box(-H - 4, -H, -2, 40, -H, H, 'bound'));
  boxes.push(box(H, H + 4, -2, 40, -H, H, 'bound'));

  // 中心: 2 段の台座と炉心
  boxes.push(box(-7, 7, 0, 0.45, -7, 7, 'dais'));
  boxes.push(box(-5, 5, 0, 0.9, -5, 5, 'dais'));
  boxes.push(box(-1.6, 1.6, 0, 9, -1.6, 1.6, 'core'));

  // 以下は 4 回対称
  const quarter: Box[] = [];
  // 北の高台（壁ぎわ）と、両端の階段（1 段は高さ 0.3m・奥行き 1m の 7 段。経路探索のマス目 1m にそろえる）
  quarter.push(box(-8, 8, 0, PLATFORM_TOP, -H, -30, 'platform'));
  for (let i = 0; i < 7; i++) {
    const top = PLATFORM_TOP - 0.3 * (i + 1);
    quarter.push(box(8 + i, 9 + i, 0, top, -H, -32, 'step'));
    quarter.push(box(-9 - i, -8 - i, 0, top, -H, -32, 'step'));
  }
  // 柱
  quarter.push(box(13.5, 16.5, 0, 7, -16.5, -13.5, 'pillar'));
  // 低い遮蔽（飛び乗れる高さ）
  quarter.push(box(6, 11, 0, 1.1, -21, -20, 'cover'));
  quarter.push(box(-11, -6, 0, 1.1, -21, -20, 'cover'));
  for (let k = 0; k < 4; k++) for (const b of quarter) boxes.push(rotBox(k, b));

  const pads: JumpPad[] = [];
  for (let k = 0; k < 4; k++) {
    // 高台へ飛び乗るジャンプ台
    const [px, pz] = rot(k, 0, -23.5);
    const [vx, vz] = rot(k, 0, -9);
    pads.push({ x: px, z: pz, r: 1.5, vx, vy: 13.5, vz });
    // 四隅の真上に飛ぶジャンプ台
    const [cx, cz] = rot(k, 26, -26);
    pads.push({ x: cx, z: cz, r: 1.5, vx: 0, vy: 17, vz: 0 });
  }

  const groundSpawns: Vec3[] = [];
  for (let k = 0; k < 4; k++) {
    for (const [x, z] of [
      [30.5, -30.5],
      [20, -32.5],
      [32.5, -20],
    ]) {
      const [sx, sz] = rot(k, x, z);
      groundSpawns.push(v3(sx, 0, sz));
    }
  }

  return { half: H, boxes, pads, groundSpawns, playerStart: v3(0, 0, 15) };
}
