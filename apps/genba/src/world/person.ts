/** 人の形。丸みのある簡単な体を、部位ごとに組み立てる。前は -z */
import { BufferGeometry, CapsuleGeometry, Color, Float32BufferAttribute, Group, LatheGeometry, Matrix4, Mesh, MeshStandardMaterial, Object3D, SphereGeometry, BoxGeometry, TorusGeometry, Vector2 } from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export type Look = { jacket: string; pants: string; shirt?: string; tie?: string; hair: string; skin?: string; long?: boolean; card?: string; glasses?: boolean; bag?: string; skirt?: boolean };
export type Pose = 'stand' | 'sit' | 'type' | 'hold' | 'phone' | 'eat';

let body: MeshStandardMaterial | null = null;
export const bodyMat = () => (body ??= new MeshStandardMaterial({ vertexColors: true, roughness: 0.78 }));
export function dropPeople(): void {
  body?.dispose();
  body = null;
}
const col = new Color();
function piece(g: BufferGeometry, color: string, x: number, y: number, z: number, o: { s?: [number, number, number]; r?: [number, number, number] } = {}): BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g;
  if (o.s) n.scale(...o.s);
  if (o.r) (n.rotateX(o.r[0]), n.rotateY(o.r[1]), n.rotateZ(o.r[2]));
  n.translate(x, y, z);
  for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k);
  n.clearGroups();
  col.set(color);
  const c = new Float32Array(n.attributes.position.count * 3);
  for (let i = 0; i < c.length; i += 3) (c[i] = col.r, c[i + 1] = col.g, c[i + 2] = col.b);
  n.setAttribute('color', new Float32BufferAttribute(c, 3));
  return n;
}
const mesh = (...list: BufferGeometry[]) => {
  const m = new Mesh(mergeGeometries(list, false), bodyMat());
  m.castShadow = true;
  return m;
};
const ball = (r: number, seg = 16) => new SphereGeometry(r, seg, Math.round(seg * 0.7));
const cap = (r: number, l: number) => new CapsuleGeometry(r, l, 4, 10);

export class Person {
  readonly group = new Group();
  readonly head = new Group();
  readonly armL = new Group();
  readonly armR = new Group();
  private readonly foreL = new Group();
  private readonly foreR = new Group();
  private readonly legL = new Group();
  private readonly legR = new Group();
  private readonly shinL = new Group();
  private readonly shinR = new Group();
  private readonly up = new Group();
  pose: Pose;
  /** 動きのずれ */
  phase = Math.random() * 10;
  walking = false;
  private path: { x: number; z: number }[] = [];
  private done: (() => void) | null = null;
  private armBase = [0, 0];

  constructor(l: Look, pose: Pose, fixed = true) {
    this.pose = pose;
    const skin = l.skin ?? '#e8bd99';
    const shirt = l.shirt ?? '#f3f5f7';
    const torso = new LatheGeometry([[0.001, 0], [0.15, 0], [0.165, 0.06], [0.158, 0.2], [0.182, 0.36], [0.19, 0.44], [0.15, 0.51], [0.062, 0.55], [0.05, 0.6], [0.001, 0.6]].map(([x, y]) => new Vector2(x, y)), 20);
    const parts = [piece(torso, l.jacket, 0, 0, 0, { s: [1.08, 1, 0.66] }), piece(cap(0.046, 0.08), skin, 0, 0.6, 0)];
    // シャツの胸もと・ネクタイ・入館証
    parts.push(piece(new BoxGeometry(0.075, 0.2, 0.02), shirt, 0, 0.42, -0.117, { r: [0.1, 0, 0] }));
    parts.push(piece(new BoxGeometry(0.13, 0.035, 0.1), shirt, 0, 0.55, -0.012));
    if (l.tie) parts.push(piece(new BoxGeometry(0.03, 0.2, 0.014), l.tie, 0, 0.4, -0.131, { r: [0.08, 0, 0] }));
    if (l.card) {
      for (const s of [-1, 1]) parts.push(piece(new BoxGeometry(0.01, 0.27, 0.008), l.card, s * 0.045, 0.4, -0.131, { r: [0.06, 0, s * -0.26] }));
      parts.push(piece(new BoxGeometry(0.075, 0.1, 0.008), '#ffffff', 0, 0.2, -0.128));
      parts.push(piece(new BoxGeometry(0.075, 0.025, 0.01), l.card, 0, 0.24, -0.128));
    }
    if (l.bag) parts.push(piece(new BoxGeometry(0.3, 0.42, 0.15), l.bag, 0, 0.27, 0.2));
    this.up.add(mesh(...parts));
    // 頭
    const hair = l.hair;
    const h = [
      piece(ball(0.1, 20), skin, 0, 0.1, 0, { s: [0.92, 1.18, 1] }),
      // 髪: 後ろへかたむけたかぶさり・後頭部・横・前髪
      piece(new SphereGeometry(0.107, 22, 12, 0, Math.PI * 2, 0, 1.5), hair, 0, 0.112, 0.008, { s: [0.98, 1.2, 1.04], r: [0.62, 0, 0] }),
      piece(ball(0.092, 16), hair, 0, 0.1, 0.03, { s: [1.02, 1.1, 0.92] }),
      piece(ball(0.05, 12), hair, 0.03, 0.193, -0.058, { s: [1.25, 0.5, 0.75], r: [0.7, 0, -0.18] }),
      piece(ball(0.045, 12), hair, -0.042, 0.189, -0.056, { s: [1.05, 0.5, 0.75], r: [0.7, 0, 0.28] }),
      piece(ball(0.03, 10), hair, -0.086, 0.135, -0.012, { s: [0.4, 1.3, 0.9] }), piece(ball(0.03, 10), hair, 0.086, 0.135, -0.012, { s: [0.4, 1.3, 0.9] }),
      piece(ball(0.02, 8), skin, -0.092, 0.09, 0.005), piece(ball(0.02, 8), skin, 0.092, 0.09, 0.005),
      piece(ball(0.012, 8), skin, 0, 0.088, -0.101), piece(new BoxGeometry(0.036, 0.006, 0.01), '#a35d4e', 0, 0.045, -0.092),
    ];
    for (const s of [-1, 1]) {
      h.push(piece(ball(0.0105, 8), '#20242a', s * 0.034, 0.112, -0.093, { s: [1, 1.35, 0.6].map((v) => v) as [number, number, number] }));
      h.push(piece(new BoxGeometry(0.032, 0.006, 0.008), hair, s * 0.035, 0.14, -0.095));
      if (l.glasses) h.push(piece(new TorusGeometry(0.023, 0.003, 6, 16), '#22262c', s * 0.034, 0.112, -0.104));
    }
    if (l.long) h.push(piece(cap(0.085, 0.12), hair, 0, 0.05, 0.045, { s: [1.05, 1, 0.65] }));
    this.head.add(mesh(...h));
    this.head.position.set(0, 0.62, -0.005);
    this.up.add(this.head);
    // 腕
    for (const [arm, fore, s] of [[this.armL, this.foreL, -1], [this.armR, this.foreR, 1]] as const) {
      arm.position.set(s * 0.215, 0.46, 0);
      arm.add(mesh(piece(cap(0.049, 0.2), l.jacket, 0, -0.12, 0)));
      fore.position.y = -0.26;
      fore.add(mesh(piece(cap(0.04, 0.18), l.jacket, 0, -0.1, 0), piece(ball(0.043, 10), skin, 0, -0.24, 0, { s: [0.8, 1.2, 0.9] })));
      arm.add(fore);
      this.up.add(arm);
    }
    // 足
    for (const [leg, shin, s] of [[this.legL, this.shinL, -1], [this.legR, this.shinR, 1]] as const) {
      leg.position.set(s * 0.088, 0.02, 0);
      leg.add(mesh(piece(cap(0.078, 0.3), l.pants, 0, -0.2, 0)));
      shin.position.y = -0.42;
      shin.add(mesh(piece(cap(0.057, 0.3), l.skirt ? skin : l.pants, 0, -0.18, 0), piece(ball(0.06, 10), '#23262b', 0, -0.4, -0.05, { s: [0.85, 0.7, 1.9] })));
      leg.add(shin);
      this.up.add(leg);
    }
    this.up.position.y = 0.86;
    this.group.add(this.up);
    this.setPose(pose);
    if (fixed) this.bake();
  }

  setPose(p: Pose): void {
    this.pose = p;
    const sit = p === 'sit' || p === 'type' || p === 'eat';
    this.up.position.y = sit ? 0.5 : 0.86;
    for (const l of [this.legL, this.legR]) l.rotation.x = sit ? 1.45 : 0;
    for (const s of [this.shinL, this.shinR]) s.rotation.x = sit ? -1.4 : 0;
    const arms = (a: number, f: number, b = a, g = f) => {
      this.armBase = [a, b];
      this.armL.rotation.set(a, 0, -0.1);
      this.armR.rotation.set(b, 0, 0.1);
      this.foreL.rotation.x = f;
      this.foreR.rotation.x = g;
    };
    if (p === 'type') arms(0.55, 0.95);
    else if (p === 'sit') arms(0.4, 0.75);
    else if (p === 'eat') arms(0.45, 0.8, 0.7, 1.5);
    else if (p === 'phone') arms(0.05, 0.1, 0.5, 1.6);
    else if (p === 'hold') arms(0.05, 0.1, 2.75, 0.25);
    else arms(0.03, 0.12);
    this.head.rotation.x = p === 'type' ? -0.16 : p === 'phone' ? -0.4 : 0;
  }

  /** 動かない部分をまとめて、描画の回数を減らす */
  private bake(): void {
    this.group.updateMatrixWorld(true);
    const squash = (root: Object3D, skip: Object3D[]) => {
      const inv = new Matrix4().copy(root.matrixWorld).invert();
      const list: BufferGeometry[] = [];
      const gone: Mesh[] = [];
      const visit = (o: Object3D) => {
        if (skip.includes(o)) return;
        if (o instanceof Mesh) {
          list.push(o.geometry.clone().applyMatrix4(new Matrix4().multiplyMatrices(inv, o.matrixWorld)));
          gone.push(o);
        }
        o.children.forEach(visit);
      };
      visit(root);
      for (const m of gone) (m.geometry.dispose(), m.removeFromParent());
      root.add(mesh(...list));
    };
    for (const p of [this.head, this.armL, this.armR]) squash(p, []);
    squash(this.up, [this.head, this.armL, this.armR]);
  }

  /** 道順にそって歩く */
  walk(path: { x: number; z: number }[], done?: () => void): void {
    this.path = [...path];
    this.done = done ?? null;
    this.walking = true;
    this.setPose('stand');
  }
  face(x: number, z: number): void {
    this.group.rotation.y = Math.atan2(-(x - this.group.position.x), -(z - this.group.position.z));
  }

  update(t: number, dt: number, still: boolean): void {
    const k = t + this.phase;
    if (this.walking) {
      const p = this.path[0];
      const g = this.group.position;
      const dx = p.x - g.x;
      const dz = p.z - g.z;
      const d = Math.hypot(dx, dz);
      const step = 1.5 * dt;
      if (d <= step) {
        g.set(p.x, g.y, p.z);
        this.path.shift();
        if (!this.path.length) {
          this.walking = false;
          this.setPose('stand');
          const f = this.done;
          this.done = null;
          f?.();
        }
        return;
      }
      g.x += (dx / d) * step;
      g.z += (dz / d) * step;
      const want = Math.atan2(-dx, -dz);
      const now = this.group.rotation.y;
      this.group.rotation.y = now + Math.atan2(Math.sin(want - now), Math.cos(want - now)) * Math.min(1, dt * 8);
      const s = Math.sin(k * 7.2);
      this.legL.rotation.x = s * 0.5;
      this.legR.rotation.x = -s * 0.5;
      this.shinL.rotation.x = -Math.max(0, -Math.cos(k * 7.2)) * 0.8;
      this.shinR.rotation.x = -Math.max(0, Math.cos(k * 7.2)) * 0.8;
      this.armL.rotation.x = -s * 0.4;
      this.armR.rotation.x = s * 0.4;
      return;
    }
    if (still) return;
    this.head.rotation.y = Math.sin(k * 0.37) * 0.22 * (Math.sin(k * 0.13) > 0.2 ? 1 : 0.2);
    if (this.pose === 'type') {
      const on = Math.sin(k * 0.5) > -0.5 ? 1 : 0;
      this.armL.rotation.x = this.armBase[0] + Math.sin(k * 13) * 0.022 * on;
      this.armR.rotation.x = this.armBase[1] + Math.sin(k * 11 + 2) * 0.022 * on;
    } else if (this.pose === 'eat') this.armR.rotation.x = this.armBase[1] + Math.max(0, Math.sin(k * 0.9)) * 0.3;
    this.up.scale.y = 1 + Math.sin(k * 1.6) * 0.004;
  }
}

const HAIR = ['#1d1a1c', '#2b2422', '#3b2c25', '#191b22', '#55443a', '#6b6a6c'];
const JACKET = ['#2b3547', '#3d434c', '#1f2a3a', '#4c5a6e', '#5e6b63', '#7a6a5c', '#8a9bb0', '#d9dee4', '#51465a', '#345258'];
const PANTS = ['#232a36', '#2e3238', '#3a3f4a', '#54503f', '#1d222c'];
/** まわりの人の見た目 */
export function randomLook(r: () => number, o: Partial<Look> = {}): Look {
  const pick = <T,>(a: T[]) => a[Math.floor(r() * a.length)];
  const long = r() < 0.42;
  return { jacket: pick(JACKET), pants: pick(PANTS), hair: pick(HAIR), skin: pick(['#e8bd99', '#efc9a8', '#dcab85', '#e3b592']), shirt: pick(['#f3f5f7', '#dbe6f2', '#f2ead9']), tie: !long && r() < 0.4 ? pick(['#7a2632', '#22406b', '#5b5f38']) : undefined, long, glasses: r() < 0.3, ...o };
}
/** 名前のある人たち */
export const CAST: Record<string, Look> = {
  leader: { jacket: '#27395a', pants: '#232a36', tie: '#7a2632', hair: '#2b2422', glasses: true, card: '#2a6fb0' },
  member: { jacket: '#b9c9b6', pants: '#54503f', hair: '#3b2c25', long: true, card: '#d9534a' },
  sales: { jacket: '#5b7fb5', pants: '#2b3547', tie: '#e0a030', hair: '#191b22' },
  boss: { jacket: '#6a5f57', pants: '#2e3238', tie: '#8a3b2e', hair: '#6b6a6c', glasses: true },
  kouhai: { jacket: '#1f2a3a', pants: '#1d222c', hair: '#1d1a1c', long: true, shirt: '#ffffff' },
  friend: { jacket: '#3f7a72', pants: '#3a3f4a', hair: '#3b2c25' },
  guard: { jacket: '#23406a', pants: '#1c2c48', tie: '#11192a', hair: '#1d1a1c', card: '#e0b030' },
};
