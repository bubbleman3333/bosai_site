/**
 * 地上の敵の経路探索。1m のマス目に「立てる面の高さ」を持たせ、プレイヤーからの幅優先探索で
 * 各マスの「ゴールまでの歩数」を出す（流れ場）。段差は STEP_UP まで上がれ、下りは落ちてよい。
 */
import { STEP_UP, type Level } from './level.ts';

const CLEAR = 0.45;
const TALL = 3;
const NB: ReadonlyArray<readonly [number, number]> = [
  [1, 0],
  [-1, 0],
  [0, 1],
  [0, -1],
  [1, 1],
  [1, -1],
  [-1, 1],
  [-1, -1],
];

export class Nav {
  readonly n: number;
  readonly half: number;
  /** 立てる面の高さ */
  readonly h: Float32Array;
  /** 1 = 通れない（高い壁・柱） */
  readonly solid: Uint8Array;
  /** ゴールまでの歩数（届かないマスは -1） */
  readonly dist: Int16Array;
  private readonly queue: Int32Array;

  constructor(level: Level) {
    this.half = level.half;
    this.n = level.half * 2;
    const n = this.n;
    this.h = new Float32Array(n * n);
    this.solid = new Uint8Array(n * n);
    this.dist = new Int16Array(n * n).fill(-1);
    this.queue = new Int32Array(n * n);
    for (let j = 0; j < n; j++) {
      for (let i = 0; i < n; i++) {
        const cx = -this.half + i + 0.5;
        const cz = -this.half + j + 0.5;
        let top = 0;
        let solid = 0;
        for (const b of level.boxes) {
          if (b.max.y > TALL) {
            if (cx + 0.5 + CLEAR > b.min.x && cx - 0.5 - CLEAR < b.max.x && cz + 0.5 + CLEAR > b.min.z && cz - 0.5 - CLEAR < b.max.z) solid = 1;
          } else if (cx >= b.min.x && cx <= b.max.x && cz >= b.min.z && cz <= b.max.z && b.max.y > top) {
            top = b.max.y;
          }
        }
        this.h[j * n + i] = top;
        this.solid[j * n + i] = solid;
      }
    }
  }

  cellOf(x: number, z: number): number {
    const i = Math.floor(x + this.half);
    const j = Math.floor(z + this.half);
    if (i < 0 || j < 0 || i >= this.n || j >= this.n) return -1;
    return j * this.n + i;
  }

  /** a から b へ歩けるか（上りは STEP_UP まで） */
  private canWalk(a: number, b: number): boolean {
    return !this.solid[b] && this.h[b] - this.h[a] <= STEP_UP + 0.01;
  }

  /** プレイヤーの位置から流れ場を作り直す。足もとのまわり 1.5m のマスをゴールにする（遮蔽の上や空中にいても近くまで来る） */
  update(px: number, pz: number, py: number): void {
    const n = this.n;
    const dist = this.dist;
    dist.fill(-1);
    let head = 0;
    let tail = 0;
    const ci = Math.floor(px + this.half);
    const cj = Math.floor(pz + this.half);
    // まずプレイヤーが立っている面と同じ高さのマス、無ければまわりの床
    for (let pass = 0; pass < 2 && tail === 0; pass++) {
      for (let dj = -1; dj <= 1; dj++) {
        for (let di = -1; di <= 1; di++) {
          const i = ci + di;
          const j = cj + dj;
          if (i < 0 || j < 0 || i >= n || j >= n) continue;
          const c = j * n + i;
          if (this.solid[c]) continue;
          if (pass === 0 && Math.abs(this.h[c] - py) > STEP_UP) continue;
          if (pass === 0 && (di !== 0 || dj !== 0)) continue;
          dist[c] = 0;
          this.queue[tail++] = c;
        }
      }
    }
    while (head < tail) {
      const c = this.queue[head++];
      const ci2 = c % n;
      const cj2 = (c - ci2) / n;
      const d = dist[c] + 1;
      for (let k = 0; k < 8; k++) {
        const ni = ci2 + NB[k][0];
        const nj = cj2 + NB[k][1];
        if (ni < 0 || nj < 0 || ni >= n || nj >= n) continue;
        const nc = nj * n + ni;
        if (dist[nc] !== -1 || this.solid[nc]) continue;
        // 敵は nc から c へ歩く
        if (!this.canWalk(nc, c)) continue;
        if (k >= 4) {
          // 斜めは、角をかすめないように両隣も通れること
          const a = cj2 * n + ni;
          const b = nj * n + ci2;
          if (this.solid[a] || this.solid[b] || !this.canWalk(nc, a) || !this.canWalk(nc, b)) continue;
        }
        dist[nc] = d;
        this.queue[tail++] = nc;
      }
    }
  }

  /** (x, z) からゴールへ向かう向き（単位ベクトル）を out に入れる。道が無ければ false */
  dir(x: number, z: number, out: { x: number; z: number }): boolean {
    const n = this.n;
    const c = this.cellOf(x, z);
    if (c < 0 || this.dist[c] < 0) return false;
    if (this.dist[c] === 0) return false;
    const ci = c % n;
    const cj = (c - ci) / n;
    let best = this.dist[c];
    let bi = -1;
    let bj = -1;
    for (let k = 0; k < 8; k++) {
      const ni = ci + NB[k][0];
      const nj = cj + NB[k][1];
      if (ni < 0 || nj < 0 || ni >= n || nj >= n) continue;
      const nc = nj * n + ni;
      const d = this.dist[nc];
      if (d < 0 || d >= best || !this.canWalk(c, nc)) continue;
      if (k >= 4) {
        const a = cj * n + ni;
        const b = nj * n + ci;
        if (this.solid[a] || this.solid[b] || !this.canWalk(c, a) || !this.canWalk(c, b)) continue;
      }
      best = d;
      bi = ni;
      bj = nj;
    }
    if (bi < 0) return false;
    const tx = -this.half + bi + 0.5 - x;
    const tz = -this.half + bj + 0.5 - z;
    const len = Math.hypot(tx, tz) || 1;
    out.x = tx / len;
    out.z = tz / len;
    return true;
  }
}
