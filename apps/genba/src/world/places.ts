/** 場所の組み立て。座標はメートル。北 = -z。会社名・掲示はすべて架空 */
import { BufferGeometry, CylinderGeometry, Group, IcosahedronGeometry, Mesh, TorusGeometry, Vector3, type MeshStandardMaterial } from 'three';
import type { ProjectId } from '../sim/types.ts';
import { Kit, glass, glow, mat, texMat, type Solid, type Spot } from './kit.ts';
import { CAST, Person, randomLook, type Look, type Pose } from './person.ts';
import { asphalt, board, carpet, ceiling, facade, plaster, poster, screen, seeded, sign, stone, wood } from './textures.ts';
import type { Place } from './route.ts';

export type Cast = 'normal' | 'meeting' | 'visit' | 'lunch' | 'sales' | 'night' | 'story';
export type Built = {
  group: Group;
  solids: Solid[];
  spots: Spot[];
  people: Person[];
  start: { x: number; z: number; yaw: number };
  /** 太陽の当たる向き（部屋の外から）と影の範囲 */
  sun: Vector3;
  span: number;
  /** 屋内ほど空の光を弱くする */
  indoor: number;
  /** 窓明かり（夜だけ光る） */
  lit: MeshStandardMaterial[];
  /** 天井の照明（消灯・点灯） */
  update?: (t: number, dt: number, eye: Vector3, still: boolean) => void;
  /** 場所ごとの出来事 */
  signal?: (name: string) => void;
  cast?: (c: Cast) => void;
  clockAt?: Vector3 & { ry?: number };
};
const PI = Math.PI;
const H = PI / 2;

/** 窓の外の街。y は地面の高さ */
function city(k: Kit, y: number, near: number, far: number, seed: number, only?: (x: number, z: number) => boolean): MeshStandardMaterial[] {
  const r = seeded(seed);
  const ms = [0, 1, 2, 3].map((i) => {
    const m = texMat(facade(i, false), { rough: 0.55 });
    m.emissiveMap = facade(i, true);
    m.emissive.set('#fff');
    m.emissiveIntensity = 0;
    return m;
  });
  for (let i = 0; i < 90; i++) {
    const a = r() * PI * 2;
    const d = near + (far - near) * Math.sqrt(r());
    const x = Math.sin(a) * d;
    const z = Math.cos(a) * d;
    const v = [r(), r(), r(), r()];
    if (only && !only(x, z)) continue;
    const h = 14 + v[0] ** 2 * 62;
    k.box(ms[Math.floor(v[1] * 4)], 9 + v[2] * 13, h, 9 + v[3] * 13, x, y, z, { tile: 11 });
  }
  return ms;
}
const frame = (k: Kit, m: MeshStandardMaterial, w: number, h: number, x: number, y: number, z: number, ry: number) =>
  k.at(x, z, ry, () => (k.box(mat('#3a4046', 0.5), w + 0.05, h + 0.05, 0.025, 0, y - h / 2 - 0.025, -0.012), k.plane(m, w, h, 0, y, 0.004, [0, 0, 0])));

function chair(k: Kit, c = '#2f3a42'): void {
  const f = mat(c, 0.9);
  const b = mat('#1f2327', 0.5);
  k.box(f, 0.46, 0.08, 0.44, 0, 0.42, 0, { round: 0.04 });
  k.box(f, 0.42, 0.46, 0.06, 0, 0.56, 0.23, { round: 0.03, r: [0.12, 0, 0] });
  k.cyl(b, 0.025, 0.34, 0, 0.09, 0);
  k.box(b, 0.5, 0.03, 0.05, 0, 0.05, 0);
  k.box(b, 0.05, 0.03, 0.5, 0, 0.05, 0);
  k.blob(0, 0, 0.9, 0.9);
}
function plant(k: Kit, x: number, z: number, s = 1): void {
  k.cyl(mat('#e9e6df', 0.6), 0.15 * s, 0.34 * s, x, 0, z, { r2: 0.19 * s });
  const g = [mat('#3f7a4d', 0.8), mat('#54935c', 0.8), mat('#2f6340', 0.8)];
  const r = seeded(Math.round(x * 97 + z * 31));
  for (let i = 0; i < 16; i++) {
    const a = r() * PI * 2;
    const b = 0.25 + r() * 0.75;
    k.geo(g[i % 3], new CylinderGeometry(0.005, 0.045 * s, 0.75 * s, 5), x + Math.sin(a) * 0.17 * s * b, (0.62 + r() * 0.35) * s, z + Math.cos(a) * 0.17 * s * b, [Math.cos(a) * 0.6 * b, 0, -Math.sin(a) * 0.6 * b]);
  }
  k.blob(x, z, 0.9 * s, 0.9 * s);
  k.solid(x, z, 0.36 * s, 0.36 * s);
}
function vending(k: Kit, c: string): void {
  k.box(mat(c, 0.4), 0.95, 1.85, 0.7, 0, 0, 0, { solid: true, round: 0.02 });
  k.box(glow('#e9f4f6', 0.75), 0.8, 0.85, 0.02, 0, 0.85, 0.35);
  const cs = ['#c8443c', '#2f7fb5', '#3f8f56', '#e0a030', '#5a4636', '#f0f0f0'];
  for (let i = 0; i < 21; i++) k.cyl(mat(cs[(i * 5) % 6], 0.35, 0.2), 0.035, 0.15, -0.33 + (i % 7) * 0.11, 0.9 + Math.floor(i / 7) * 0.27, 0.37, { seg: 10 });
  k.box(mat('#20262b', 0.5), 0.6, 0.16, 0.02, 0, 0.3, 0.35);
  k.blob(0, 0.3, 1.5, 1.1);
}
const put = (g: Group, list: Person[], p: Person, x: number, z: number, ry: number, y = 0) => {
  p.group.position.set(x, y, z);
  p.group.rotation.y = ry;
  g.add(p.group);
  list.push(p);
  return p;
};
/** 壁の時計。針は engine が今の時刻に合わせる */
function clockAt(k: Kit, x: number, y: number, z: number, ry: number): Vector3 & { ry?: number } {
  k.at(x, z, ry, () => (k.cyl(mat('#2b3136', 0.4), 0.2, 0.04, 0, y - 0.02, 0, { rot: [H, 0, 0], seg: 32 }), k.cyl(mat('#fbfbf8', 0.6), 0.18, 0.045, 0, y - 0.022, 0.004, { rot: [H, 0, 0], seg: 32 })));
  const v = new Vector3(x, y, z) as Vector3 & { ry?: number };
  v.ry = ry;
  return v;
}

// ── 自宅（1K のアパート） ──────────────────────────
function home(): Built {
  const k = new Kit();
  const people: Person[] = [];
  const wall = texMat(plaster(), { color: '#efe8dc' });
  k.floor(texMat(wood('#c39a6b', '#7a5736'), { rough: 0.5 }), -3, 3, -3.5, 3.5, 1.4);
  k.ceil(texMat(plaster(), { color: '#f3efe8' }), -3, 3, -3.5, 3.5, 2.4, 2);
  k.box(wall, 0.12, 2.4, 7, -3.06, 0, 0, { solid: true });
  k.box(wall, 0.12, 2.4, 7, 3.06, 0, 0, { solid: true });
  k.box(wall, 6.2, 2.4, 0.12, 0, 0, 3.56, { solid: true });
  // 北の掃き出し窓
  k.box(wall, 1.2, 2.4, 0.12, -2.4, 0, -3.56);
  k.box(wall, 1.9, 2.4, 0.12, 2.05, 0, -3.56);
  k.box(wall, 6.2, 0.35, 0.12, 0, 2.05, -3.56);
  k.solid(0, -3.56, 6.2, 0.12);
  const al = mat('#c9ced1', 0.4, 0.4);
  for (const x of [-1.8, -0.35, 1.1]) k.box(al, 0.06, 2.05, 0.06, x, 0, -3.52);
  k.box(al, 2.9, 0.05, 0.06, -0.35, 0, -3.52);
  k.plane(glass(), 2.9, 2, -0.35, 1.02, -3.52, [0, 0, 0]);
  const cur = mat('#7f9c98', 0.95);
  for (let i = 0; i < 6; i++) (k.cyl(cur, 0.06, 2, -1.95 + i * 0.09, 0.05, -3.4, { seg: 8 }), k.cyl(cur, 0.06, 2, 0.85 + i * 0.09, 0.05, -3.4, { seg: 8 }));
  k.box(mat('#aeb4b5'), 6, 0.1, 1, 0, -0.1, -4.1);
  k.box(mat('#d5d8d6'), 6, 0.95, 0.08, 0, 0, -4.6);
  // ベッド
  k.at(-2.1, -1.9, 0, () => {
    k.box(mat('#8a6a4c', 0.6), 1.15, 0.28, 2.1, 0, 0, 0, { solid: true, round: 0.02 });
    k.box(mat('#f2f1ec', 0.95), 1.08, 0.2, 2.0, 0, 0.26, 0, { round: 0.08 });
    k.box(mat('#5d7ea8', 0.95), 1.18, 0.16, 1.3, 0.04, 0.4, 0.36, { round: 0.07, r: [0, 0.05, 0.02] });
    k.box(mat('#fbfaf6', 0.95), 0.6, 0.13, 0.38, 0, 0.45, -0.72, { round: 0.06 });
    k.blob(0, 0, 2, 2.9);
  });
  // 枕元の台とスマホ
  k.box(mat('#a07c58', 0.6), 0.42, 0.45, 0.4, -1.22, 0, -2.6, { solid: true, round: 0.01 });
  k.box(mat('#14181d', 0.2), 0.08, 0.012, 0.16, -1.2, 0.45, -2.55, { r: [0, 0.3, 0] });
  k.box(glow('#8fe6cf', 1.3), 0.068, 0.004, 0.14, -1.2, 0.462, -2.55, { r: [0, 0.3, 0] });
  k.cyl(mat('#e8dcc0', 0.9), 0.1, 0.16, -1.32, 0.62, -2.7, { r2: 0.07 });
  k.cyl(al, 0.015, 0.18, -1.32, 0.45, -2.7);
  k.spot('alarm', 'アラームを止める', -1.2, 0.5, -2.55, [-0.7, -1.9], { reach: 1.7 });
  // 机
  k.at(2.6, -1.3, -H, () => {
    k.box(mat('#d9c4a3', 0.5), 1.35, 0.04, 0.65, 0, 0.7, 0, { round: 0.01 });
    k.solid(0, 0, 1.35, 0.65);
    for (const x of [-0.62, 0.62]) for (const z of [-0.27, 0.27]) k.box(mat('#3a3f44', 0.5), 0.04, 0.7, 0.04, x, 0, z);
    monitor(k, 0, -0.12, 0, 0.62);
    k.box(mat('#2a2e33', 0.6), 0.4, 0.018, 0.14, 0, 0.74, 0.14);
    k.box(mat('#2a2e33', 0.6), 0.06, 0.02, 0.1, 0.3, 0.74, 0.14, { round: 0.01 });
    mug(k, -0.45, 0.1, '#c8503c');
    k.box(mat('#f7f6f0'), 0.2, 0.01, 0.28, 0.5, 0.74, -0.1, { r: [0, 0.2, 0] });
    k.at(0, 0.72, 0.1, () => chair(k, '#46535b'));
    k.blob(0, 0, 2, 1.3);
    k.spot('desk', '机に向かう', 0, 0.95, -0.1, [0, 1.15], { reach: 2, seat: [0, 1.16, 0.62], look: [0, 1.02, -0.12] });
  });
  // 台所
  k.at(2.68, 2, -H, () => {
    k.box(mat('#e7e3da', 0.5), 1.9, 0.84, 0.58, 0, 0, 0, { solid: true });
    k.box(mat('#b9bfc2', 0.25, 0.6), 1.92, 0.03, 0.6, 0, 0.84, 0);
    k.box(mat('#23272b', 0.3), 0.5, 0.02, 0.4, -0.5, 0.87, 0);
    k.cyl(mat('#d9534a', 0.4), 0.12, 0.12, -0.5, 0.89, 0, { r2: 0.13 });
    k.box(mat('#8f979b', 0.3, 0.6), 0.5, 0.01, 0.36, 0.45, 0.872, 0);
    k.box(mat('#e7e3da', 0.5), 1.9, 0.6, 0.34, 0, 1.6, -0.12);
    k.spot('kitchen', '昼ごはんにする', -0.4, 1, 0, [-0.2, 0.85], { reach: 1.8 });
  });
  k.box(mat('#cfd6d8', 0.35, 0.3), 0.55, 1.5, 0.55, 2.7, 0, 0.65, { solid: true, round: 0.03 });
  // ちゃぶ台・ラグ・棚・スーツ
  k.box(mat('#c9b28f', 1), 1.9, 0.015, 1.5, -0.6, 0, 0.9);
  k.cyl(mat('#7f5b3d', 0.5), 0.4, 0.04, -0.9, 0.32, 1, { seg: 28 });
  k.solid(-0.9, 1, 0.6, 0.6);
  for (const a of [0, 1, 2, 3]) k.cyl(mat('#5a402b'), 0.02, 0.33, -0.9 + Math.cos(a * H + 0.7) * 0.28, 0, 1 + Math.sin(a * H + 0.7) * 0.28);
  k.box(mat('#4c6f9c'), 0.17, 0.03, 0.24, -0.85, 0.36, 1.02, { r: [0, 0.5, 0] });
  k.at(-2.82, 1.2, H, () => {
    k.box(mat('#8a6a4c', 0.7), 1.1, 1.5, 0.28, 0, 0, 0, { solid: true });
    const r = seeded(3);
    for (let s = 0; s < 4; s++) for (let i = 0; i < 11; i++) k.box(mat(['#b5483c', '#2f6d8f', '#e2c878', '#4c7a56', '#eceae2', '#5b4a72'][Math.floor(r() * 6)]), 0.05 + r() * 0.03, 0.2 + r() * 0.06, 0.02, -0.46 + i * 0.09, 0.08 + s * 0.36, 0.14);
  });
  k.box(al, 0.9, 0.03, 0.03, -2.4, 1.75, 2.9);
  k.box(mat('#27395a', 0.95), 0.07, 0.8, 0.45, -2.6, 0.93, 2.9, { round: 0.03 });
  k.box(mat('#f1f3f5', 0.95), 0.06, 0.75, 0.42, -2.42, 0.98, 2.9, { round: 0.03 });
  k.box(mat('#7a6a5c', 0.95), 0.07, 0.95, 0.45, -2.24, 0.78, 2.9, { round: 0.03 });
  for (const x of [-2.83, -1.97]) k.box(al, 0.03, 1.77, 0.03, x, 0, 2.9);
  // 玄関
  k.box(mat('#77858c', 0.5), 0.86, 2.02, 0.05, 0.3, 0, 3.48);
  k.box(mat('#59666c', 0.5), 1, 2.1, 0.03, 0.3, 0, 3.5);
  k.box(al, 0.03, 0.14, 0.06, 0.62, 0.95, 3.43);
  k.box(mat('#9da3a4', 0.9), 1.2, 0.012, 0.8, 0.3, 0, 3.08);
  k.box(mat('#2a2320', 0.5), 0.1, 0.09, 0.27, 0.1, 0.01, 3.1, { round: 0.03 });
  k.box(mat('#2a2320', 0.5), 0.1, 0.09, 0.27, 0.24, 0.01, 3.12, { round: 0.03 });
  k.spot('door', '家を出る', 0.3, 1.2, 3.45, [0.3, 2.5], { reach: 1.9 });
  k.spot('bed', 'ベッドに倒れこむ', -1.8, 0.6, -1.6, [-1, -0.7], { reach: 1.9 });
  k.spot('window', '窓の外を見る', -0.35, 1.3, -3.5, [-0.35, -2.7], { reach: 1.4 });
  for (const [x, z, l, a] of [[0, -3.5, 6, 0], [0, 3.5, 6, PI], [-3, 0, 7, H], [3, 0, 7, -H]]) k.edge(x, z, l, a);
  const lit = city(k, -8, 26, 130, 12, (_, z) => z < -14);
  const c = clockAt(k, 2.98, 1.95, 0.0, -H);
  k.bake();
  return { group: k.group, solids: k.solids, spots: k.spots, people, start: { x: -0.9, z: -1.2, yaw: 0.25 }, sun: new Vector3(-0.35, 0.55, -1), span: 6, indoor: 0.75, lit, clockAt: c };
}
function monitor(k: Kit, x: number, z: number, kind: number, w = 0.58): void {
  const b = mat('#16191d', 0.35);
  const h = w * 0.58;
  k.box(b, w, h, 0.03, x, 0.86, z, { round: 0.01 });
  k.plane(texMat(screen(kind), { glow: 0.85 }), w - 0.03, h - 0.03, x, 0.86 + h / 2, z + 0.017, [0, 0, 0]);
  k.box(b, 0.05, 0.14, 0.03, x, 0.74, z - 0.02);
  k.box(b, 0.22, 0.012, 0.16, x, 0.738, z);
}
function mug(k: Kit, x: number, z: number, c: string): void {
  k.cyl(mat(c, 0.35), 0.036, 0.09, x, 0.74, z, { seg: 14 });
  k.geo(mat(c, 0.35), new TorusGeometry(0.025, 0.007, 6, 12), x + 0.04, 0.785, z);
}

// ── オフィス ──────────────────────────
const THEME: Record<ProjectId, { a: string; b: string; seat: string; accent: string; wall: string; name: string; floor: string }> = {
  bank: { a: '#69757f', b: '#616d78', seat: '#33425a', accent: '#1f3f66', wall: '#e6e9ea', name: '振込システム保守室', floor: '9F' },
  maker: { a: '#8a8577', b: '#817c6e', seat: '#4d5f4d', accent: '#3f6b4c', wall: '#ece8de', name: '業務システム課', floor: '4F' },
  web: { a: '#5c7f86', b: '#54757c', seat: '#c26a45', accent: '#c2542f', wall: '#f0eeea', name: 'ヨヤクル 開発フロア', floor: '6F' },
};
function office(project: ProjectId): Built {
  const k = new Kit();
  const T = THEME[project];
  const r = seeded(77);
  const people: Person[] = [];
  const X = 12;
  const Z = 8;
  const top = 2.75;
  k.floor(texMat(carpet(T.a, T.b)), -X, X, -Z, Z, 1);
  k.ceil(texMat(ceiling()), -X, X, -Z, Z, top, 0.6);
  const wall = texMat(plaster(), { color: T.wall });
  k.box(wall, 0.15, top, Z * 2, -X - 0.075, 0, 0, { solid: true });
  k.box(wall, 0.15, top, Z * 2, X + 0.075, 0, 0, { solid: true });
  k.box(wall, X * 2, top, 0.15, 0, 0, Z + 0.075, { solid: true });
  // 北の窓
  const al = mat('#d5dadc', 0.4, 0.3);
  k.box(wall, X * 2, 0.75, 0.2, 0, 0, -Z - 0.1, { solid: true });
  k.box(wall, X * 2, 0.2, 0.2, 0, top - 0.2, -Z - 0.1);
  k.box(mat('#f4f5f4', 0.5), X * 2, 0.04, 0.34, 0, 0.75, -Z + 0.05);
  for (let i = 0; i <= 12; i++) k.box(al, i % 4 === 0 ? 0.36 : 0.07, top - 0.75, i % 4 === 0 ? 0.3 : 0.09, -X + i * 2, 0.75, -Z - 0.08);
  k.plane(glass(), X * 2, top - 0.95, 0, 0.75 + (top - 0.95) / 2, -Z - 0.09, [0, 0, 0]);
  for (let i = 0; i < 12; i++) {
    const n = [2, 5, 3, 0, 4, 2, 6, 1, 3, 5, 2, 4][i];
    for (let s = 0; s < n; s++) k.box(mat('#eceeeb', 0.7), 1.86, 0.008, 0.05, -X + 1 + i * 2, top - 0.26 - s * 0.05, -Z + 0.06, { r: [0.7, 0, 0] });
  }
  // 照明
  const lamp = glow('#fdfefc', 1.15);
  for (let x = -10.5; x <= 10.6; x += 3) for (const z of [-6.2, -3.6, -1, 1.6, 4.2, 6.6]) k.box(lamp, 1.2, 0.02, 0.28, x, top - 0.015, z);
  for (let x = -9; x <= 9; x += 6) k.box(mat('#dfe3e2'), 0.9, 0.03, 0.9, x, top - 0.03, -2.4);

  // 机の島
  const seat = (cx: number, z: number, east: boolean, who: 'me' | Look | null, i: number) => {
    k.at(cx + (east ? -0.36 : 0.36), z, east ? -H : H, () => {
      k.box(mat('#eef0ee', 0.45), 1.38, 0.035, 0.7, 0, 0.7, 0, { round: 0.008 });
      k.box(mat('#c4cacb', 0.5), 0.04, 0.7, 0.6, -0.66, 0, 0);
      k.box(mat('#c4cacb', 0.5), 0.36, 0.55, 0.5, 0.46, 0, 0, { round: 0.01 });
      k.solid(0, 0, 1.38, 0.7);
      const kind = who === 'me' ? 2 : Math.floor(r() * 4);
      monitor(k, who === 'me' ? 0 : -0.12, -0.15, kind, 0.56);
      if (who !== 'me' && r() < 0.5) k.at(0.42, -0.1, -0.45, () => monitor(k, 0, 0, Math.floor(r() * 3), 0.42));
      k.box(mat('#2a2e33', 0.6), 0.38, 0.018, 0.13, -0.05, 0.735, 0.15);
      k.box(mat('#2a2e33', 0.6), 0.055, 0.022, 0.095, 0.24, 0.735, 0.16, { round: 0.01 });
      if (r() < 0.7) mug(k, -0.5, 0.05 + r() * 0.15, ['#c8503c', '#2f6d8f', '#f2f0ea', '#4c7a56'][Math.floor(r() * 4)]);
      if (r() < 0.6) k.box(mat('#f8f7f2'), 0.21, 0.02 + r() * 0.05, 0.29, 0.52, 0.735, -0.05 + r() * 0.1, { r: [0, r() * 0.5 - 0.25, 0] });
      if (r() < 0.35) for (let b = 0; b < 4; b++) k.box(mat(['#2f6d8f', '#b5483c', '#e2c878', '#4c7a56'][b]), 0.05, 0.28, 0.2, -0.62 + b * 0.055, 0.735, -0.2);
      if (r() < 0.3) k.box(mat('#ffe27a'), 0.07, 0.07, 0.003, -0.3, 0.9, -0.128);
      if (who === 'me') {
        k.box(mat('#ffe27a'), 0.08, 0.08, 0.004, 0.245, 0.93, -0.13);
        k.box(mat('#20242a', 0.4), 0.075, 0.15, 0.012, 0.62, 0.735, 0.1, { r: [-H, 0, 0] });
      }
      k.at(0, who ? 0.76 : 0.58, who === 'me' ? 0.35 : 0, () => chair(k, T.seat));
      k.blob(0, 0, 2, 1.25);
      if (who === 'me') k.spot('desk', '自席に座る', 0, 1, -0.1, [0, 1.3], { reach: 2.1, seat: [0, 1.17, 0.66], look: [0, 1.02, -0.15] });
      else if (who) {
        k.solid(0, 0.76, 0.5, 0.5);
        const p = k.pos(0, 0, 0.7);
        const n = put(k.group, people, new Person(who, 'type'), p.x, p.z, east ? -H : H);
        n.phase = i * 1.7;
      }
    });
  };
  let n = 0;
  for (const cx of [-7.6, -2.6, 2.4, 7.4]) for (const z of [-5.6, -4.2, -2.8, -1.4]) for (const east of [true, false]) {
    n++;
    const me = cx === 2.4 && z === -1.4 && east;
    const isMember = cx === 2.4 && z === -1.4 && !east;
    seat(cx, z, east, me ? 'me' : isMember ? CAST.member : r() < 0.7 ? randomLook(r, r() < 0.4 ? { card: '#d9534a' } : { card: '#2a6fb0' }) : null, n);
    if (isMember) k.spot('member', '協力会社の人に話しかける', cx + 1.05, 1.25, z, [cx + 2.1, z + 0.2], { reach: 1.8 });
  }
  // リーダーの席（島の端）
  k.at(2.4, 0.05, 0, () => {
    k.box(mat('#eef0ee', 0.45), 1.45, 0.035, 0.72, 0, 0.7, 0, { round: 0.008, solid: true });
    k.box(mat('#c4cacb', 0.5), 1.35, 0.6, 0.03, 0, 0.08, -0.3);
    monitor(k, -0.2, -0.12, 1);
    k.box(mat('#2a2e33', 0.6), 0.38, 0.018, 0.13, -0.15, 0.735, 0.15);
    mug(k, 0.35, 0.1, '#27395a');
    k.at(0, 0.78, 0, () => chair(k, T.seat));
    k.solid(0, 0.78, 0.5, 0.5);
    k.blob(0, 0, 2.1, 1.3);
    k.spot('leader', 'リーダーに話しかける', 0, 1.25, 0.72, [1.1, 0.9], { reach: 1.9 });
  });
  const leader = put(k.group, people, new Person(CAST.leader, 'type'), 2.4, 0.75, 0);

  // 会議室（ガラス張り）
  const gl = glass();
  const rail = mat('#3a4046', 0.4, 0.4);
  const pane = (x0: number, x1: number, z0: number, z1: number) => {
    const w = Math.max(0.05, x1 - x0);
    const d = Math.max(0.05, z1 - z0);
    k.solid((x0 + x1) / 2, (z0 + z1) / 2, w, d);
    k.box(rail, w, 0.06, d, (x0 + x1) / 2, 0, (z0 + z1) / 2);
    k.box(rail, w, 0.06, d, (x0 + x1) / 2, 2.15, (z0 + z1) / 2);
    k.box(wall, w, top - 2.2, d, (x0 + x1) / 2, 2.2, (z0 + z1) / 2);
    const along = w > d ? w : d;
    k.plane(gl, along, 2.1, (x0 + x1) / 2, 1.1, (z0 + z1) / 2, [0, w > d ? 0 : H, 0]);
    k.box(mat('#ffffff', 0.7), w > d ? w : 0.012, 0.1, w > d ? 0.012 : d, (x0 + x1) / 2, 1.2, (z0 + z1) / 2);
    for (let i = 0; i <= Math.round(along / 1.5); i++) k.box(rail, 0.05, 2.2, 0.05, w > d ? x0 + (i * w) / Math.round(along / 1.5) : x0, 0, w > d ? z0 : z0 + (i * d) / Math.round(along / 1.5));
  };
  pane(-12, -7.3, 2.6, 2.6);
  pane(-6, -6, 2.6, 8);
  k.box(wall, 1.3, top - 2.2, 0.05, -6.65, 2.2, 2.6);
  k.at(-9.4, 5.4, 0, () => {
    k.box(mat('#c9a77c', 0.45), 3.3, 0.05, 1.25, 0, 0.7, 0, { round: 0.02, solid: true });
    k.box(mat('#3a4046', 0.5), 2.2, 0.7, 0.1, 0, 0, 0);
    k.blob(0, 0, 4.4, 2.3);
    for (const x of [-1.1, 0, 1.1]) for (const s of [-1, 1]) k.at(x, s * 0.92, s < 0 ? PI : 0, () => chair(k, T.seat));
    for (const [x, z] of [[-0.9, 0.2], [0.2, -0.3]]) k.box(mat('#f8f7f2'), 0.21, 0.01, 0.29, x, 0.75, z, { r: [0, x, 0] });
    k.spot('meeting', '朝会に出る', 1.1, 1, -0.5, [1.5, -1.6], { reach: 2.2, seat: [1.1, 1.17, -0.86], look: [-1.6, 1.3, -0.1] });
  });
  frame(k, texMat(screen(3), { glow: 0.8 }), 1.9, 1.05, -X + 0.03, 1.5, 5.4, H);
  frame(k, texMat(board()), 2.4, 1.2, -9, 1.5, Z - 0.02, PI);
  const R = (x: number) => randomLook(seeded(Math.round(x * 100)), { card: '#2a6fb0' });
  const meeting = new Group();
  const mp: Person[] = [];
  put(meeting, mp, new Person(CAST.leader, 'stand'), -11.45, 4.5, -H - 0.5);
  put(meeting, mp, new Person(CAST.member, 'sit'), -8.3, 6.26, 0);
  put(meeting, mp, new Person(R(1.3), 'sit'), -9.4, 6.26, 0);
  put(meeting, mp, new Person(R(5.7), 'sit'), -10.5, 6.26, 0);

  // ラウンジ
  k.floor(texMat(wood('#b98f62', '#6e4d30'), { rough: 0.5 }), -5.4, 8.3, 4.1, 8, 1.4, 0.006);
  for (const x of [-4.2, -2.7, -1.2]) k.at(x, 4.0, 0, () => (k.box(mat('#f1efe9', 0.6), 1.3, 0.75, 0.32, 0, 0, 0, { solid: true }), [-0.45, -0.15, 0.15, 0.45].forEach((q) => k.geo(mat(q > 0 ? '#54935c' : '#3f7a4d', 0.9), new IcosahedronGeometry(0.2, 1), q, 0.86, 0))));
  k.at(1.2, 7.66, PI, () => {
    k.box(mat('#f1efe9', 0.5), 3.4, 0.86, 0.6, 0, 0, 0, { solid: true });
    k.box(mat('#8d6b48', 0.5), 3.44, 0.04, 0.64, 0, 0.86, 0);
    k.box(mat('#23272b', 0.35), 0.36, 0.42, 0.4, -0.4, 0.9, -0.05, { round: 0.02 });
    k.box(glow('#6fe0c8', 0.9), 0.14, 0.07, 0.01, -0.4, 1.2, 0.155);
    for (let i = 0; i < 6; i++) k.cyl(mat('#f6f4ee', 0.5), 0.035, 0.09, 0.1 + (i % 3) * 0.1, 0.9, -0.05 + Math.floor(i / 3) * 0.1);
    k.box(mat('#d99a4e', 0.8), 0.34, 0.1, 0.24, 0.85, 0.9, 0, { r: [0, 0.2, 0] });
    k.box(mat('#d5dadb', 0.3, 0.4), 0.55, 0.32, 0.4, 1.3, 0.9, -0.05, { round: 0.02 });
    k.box(mat('#f1efe9', 0.5), 3.4, 0.55, 0.34, 0, 1.65, -0.12);
    k.spot('coffee', 'コーヒーで休憩（10 分）', -0.4, 1.15, 0, [-0.4, 0.95], { reach: 1.8 });
  });
  k.at(4.2, 7.6, PI, () => vending(k, '#c23b32'));
  k.at(5.3, 7.6, PI, () => (vending(k, '#2f6d9f'), k.spot('vending', '自動販売機を見る', 0, 1.2, 0.35, [0, 1.2], { reach: 1.7 })));
  const table = (x: number, z: number) => k.at(x, z, 0, () => {
    k.box(mat('#c9a77c', 0.45), 1.5, 0.04, 0.8, 0, 0.7, 0, { round: 0.02, solid: true });
    for (const a of [-0.65, 0.65]) k.box(mat('#3a4046', 0.5), 0.05, 0.7, 0.6, a, 0, 0);
    for (const a of [-0.38, 0.38]) for (const s of [-1, 1]) k.at(a, s * 0.66, s < 0 ? PI : 0, () => chair(k, '#c26a45'));
    k.blob(0, 0, 2.3, 1.6);
  });
  table(-3.2, 6);
  table(5.6, 5.4);
  k.spot('lunch', '昼休みにする', -2.82, 0.95, 5.5, [-1.9, 5.2], { reach: 2, seat: [-2.82, 1.17, 5.38], look: [-3.3, 1.15, 6.5] });
  k.spot('sales', '営業の桐谷さんと話す', 5.98, 1.15, 6.0, [6.8, 5.1], { reach: 2.1, seat: [5.98, 1.17, 4.78], look: [5.98, 1.14, 6.0] });
  const lunch = new Group();
  const lp: Person[] = [];
  put(lunch, lp, new Person(CAST.member, 'eat'), -2.82, 6.6, 0);
  put(lunch, lp, new Person(R(3.3), 'eat'), -3.58, 6.6, 0);
  put(lunch, lp, new Person(R(6.9), 'eat'), -3.58, 5.4, PI);
  const salesG = new Group();
  const sp: Person[] = [];
  put(salesG, sp, new Person(CAST.sales, 'sit'), 5.98, 6.02, 0);
  // 壁ぎわ
  k.at(-X + 0.25, -3, H, () => [-2.7, -1.8, -0.9, 0, 0.9, 1.8, 2.7].forEach((x) => k.box(mat(x === 0 ? T.accent : '#d9dddc', 0.5), 0.88, 1.15, 0.42, x, 0, 0, { solid: true, round: 0.01 })));
  frame(k, texMat(board()), 2.6, 1.3, -X + 0.02, 1.85, -4.6, H);
  k.at(X - 0.3, -3.6, -H, () => {
    k.box(mat('#e2e5e4', 0.5), 0.7, 0.95, 0.6, 0, 0, 0, { solid: true, round: 0.03 });
    k.box(mat('#3a4046', 0.5), 0.66, 0.14, 0.56, 0, 0.95, 0, { round: 0.03 });
    k.box(glow('#7fc8ff', 0.8), 0.18, 0.02, 0.1, 0.2, 1.1, 0.2, { r: [0.3, 0, 0] });
    k.spot('printer', '複合機を見る', 0, 1, 0.2, [0, 1], { reach: 1.6 });
  });
  [0, 1, 2].forEach((i) => frame(k, texMat(poster(i)), 0.6, 0.85, X - 0.02, 1.55, -1.6 + i * 0.95, -H));
  frame(k, texMat(sign([{ t: T.name, s: 64 }, { t: `${T.floor}　関係者以外立入禁止`, s: 34, b: false }], { w: 1024, h: 256, bg: T.accent, fg: '#ffffff' })), 2.6, 0.65, 10.4, 2.35, 4.02, 0);
  plant(k, 11.4, -7.3, 1.35);
  plant(k, -11.4, -7.3, 1.35);
  plant(k, 8, 7.4, 1.2);
  plant(k, -5.4, 7.4, 1.1);
  plant(k, -5.4, 3, 1);
  k.spot('window', '窓の外を見る', 5, 1.4, -8, [5, -7.1], { reach: 1.5 });
  k.spot('whiteboard', 'ホワイトボードを読む', -X, 1.7, -4.6, [-10.6, -4.6], { reach: 1.9 });
  // エレベーターホール
  const lobby = texMat(plaster(), { color: '#cfd5d6' });
  k.box(lobby, 0.14, top, 3.9, 8.6, 0, 6.05, { solid: true });
  k.box(lobby, 0.9, top, 0.14, 9.05, 0, 4.1, { solid: true });
  k.box(lobby, 0.5, top, 0.14, 11.75, 0, 4.1, { solid: true });
  k.box(lobby, 3.4, 0.62, 0.14, 10.3, top - 0.62, 4.1);
  k.floor(texMat(stone('#b9bec0'), { rough: 0.4 }), 8.67, 12, 4.1, 8, 1.6, 0.007);
  const doors = elevator(k, 10.3, 7.98, PI, T.floor);
  k.spot('elevator', 'エレベーターで帰る', 11.25, 1.2, 7.95, [10.6, 6.8], { reach: 2.2 });
  for (const [x, z, l, a] of [[0, -8, 24, 0], [0, 8, 24, PI], [-12, 0, 16, H], [12, 0, 16, -H]]) k.edge(x, z, l, a);
  const lit = city(k, { bank: -32, maker: -14, web: -21 }[project], 34, 190, 5, (_, z) => z < -22);
  k.floor(mat('#7b8486'), -200, 200, -220, -8.4, 0, { bank: -32, maker: -14, web: -21 }[project]);
  const c = clockAt(k, -1.6, 2.1, Z - 0.02, PI);
  k.bake();

  const member = people.find((p) => Math.abs(p.group.position.x - 3.46) < 0.1 && Math.abs(p.group.position.z + 1.4) < 0.1)!;
  const visitor = new Person(CAST.leader, 'stand', false);
  k.group.add(meeting, lunch, salesG, visitor.group);
  // 通路を歩いている人
  const walker = new Person(R(9.4), 'stand', false);
  walker.group.position.set(-5.1, 0, -6.6);
  k.group.add(walker.group);
  const all = [...people, ...mp, ...lp, ...sp, visitor, walker];
  const loop = () => walker.walk([{ x: -5.1, z: 1.6 }, { x: 5, z: 1.9 }, { x: 5, z: -6.7 }, { x: 5, z: 1.9 }, { x: -5.1, z: 1.6 }, { x: -5.1, z: -6.6 }], loop);
  loop();
  const cast = (x: Cast) => {
    meeting.visible = x === 'meeting';
    lunch.visible = x === 'lunch';
    salesG.visible = x === 'sales';
    leader.group.visible = x !== 'meeting' && x !== 'visit' && x !== 'story';
    member.group.visible = x !== 'meeting' && x !== 'lunch' && x !== 'story';
    const was = visitor.group.visible;
    visitor.group.visible = x === 'visit';
    if (x === 'visit' && !was) {
      visitor.group.position.set(1.3, 0, 1.5);
      visitor.walk([{ x: 0.1, z: 1.1 }, { x: 0.15, z: -0.75 }], () => visitor.face(1.4, -1.4));
    }
    people.forEach((p, i) => p !== leader && p !== member && (p.group.visible = x === 'lunch' ? i % 3 === 0 : x === 'night' ? i % 2 === 0 : true));
  };
  visitor.group.visible = false;
  cast('normal');
  return {
    group: k.group, solids: k.solids, spots: k.spots, people: all, start: { x: 10.3, z: 6.6, yaw: 0 }, sun: new Vector3(-0.5, 0.75, -1), span: 14, indoor: 1, lit, clockAt: c, cast,
    update: (_, dt) => doors(dt, true),
  };
}
/** エレベーター。戻り値で扉を開け閉めする */
function elevator(k: Kit, x: number, z: number, ry: number, label: string): (dt: number, shut: boolean) => void {
  const steel = mat('#aab1b5', 0.32, 0.75);
  const dark = mat('#6f777c', 0.4, 0.6);
  k.at(x, z, ry, () => {
    k.box(dark, 1.5, 0.12, 0.1, 0, 2.1, 0.02);
    for (const s of [-1, 1]) (k.box(dark, 0.1, 2.1, 0.1, s * 0.7, 0, 0.02), k.box(steel, 0.64, 2.1, 0.03, s * 0.325, 0, 0.0));
    k.box(mat('#20262a', 0.4), 0.02, 2.1, 0.035, 0, 0, 0);
    k.box(mat('#d5dadb', 0.4, 0.4), 0.12, 0.26, 0.02, -0.95, 1.05, 0.01);
    k.cyl(glow('#ffc247', 1.2), 0.028, 0.012, -0.95, 1.18, 0.024, { rot: [H, 0, 0] });
    k.plane(texMat(sign([{ t: `▲ ${label}`, s: 60, c: '#ffb347' }], { w: 256, h: 96, bg: '#11151a', fg: '#ffb347' }), { glow: 1 }), 0.4, 0.15, 0, 2.32, 0.03, [0, 0, 0]);
  });
  return () => {};
}

// ── 駅のホーム ──────────────────────────
function platform(): Built {
  const k = new Kit();
  const people: Person[] = [];
  const r = seeded(31);
  k.floor(texMat(stone('#a9adad'), { rough: 0.75 }), -24, 24, -3, 3.4, 1.6);
  k.box(mat('#7d8284'), 48, 1.1, 0.3, 0, -1.1, -2.86);
  k.box(mat('#e2b81c', 0.7), 48, 0.012, 0.3, 0, 0, -2.1);
  for (let x = -23.9; x < 24; x += 0.3) k.box(mat('#c99f10', 0.7), 0.2, 0.018, 0.22, x, 0, -2.1);
  k.box(mat('#f2f2ee'), 48, 0.014, 0.1, 0, 0, -2.9);
  k.floor(mat('#6d675f', 1), -60, 60, -14, -3, 0, -1.1);
  const steel = mat('#8c8f92', 0.35, 0.8);
  for (const z of [-3.9, -5.0, -8.4, -9.5]) k.box(steel, 120, 0.14, 0.07, 0, -1, z);
  for (let x = -30; x < 30; x += 0.7) for (const z of [-4.45, -8.95]) k.box(mat('#575350', 1), 0.22, 0.08, 1.9, x, -1.08, z);
  k.solid(0, -3.05, 48, 0.2);
  const wall = texMat(plaster(), { color: '#dfe3e0' });
  k.box(wall, 48, 3.6, 0.2, 0, 0, 3.5, { solid: true });
  k.box(mat('#3c7d8a', 0.6), 48, 0.18, 0.02, 0, 2.1, 3.39);
  k.box(wall, 0.2, 3.6, 6.4, -14, 0, 0.2, { solid: true });
  k.box(wall, 0.2, 3.6, 6.4, 14, 0, 0.2, { solid: true });
  k.box(mat('#c9cfcf'), 48, 0.12, 7.4, 0, 3.6, -0.1);
  for (let x = -20; x <= 20; x += 4) k.box(mat('#7d868a', 0.5), 0.14, 0.2, 7.2, x, 3.4, -0.1);
  for (let x = -18; x <= 18; x += 3) k.box(glow('#fbfdf8', 1.1), 1.2, 0.05, 0.12, x, 3.32, 0.4);
  for (const x of [-12, -6, 6, 12]) {
    k.box(mat('#8f999c', 0.5), 0.3, 3.5, 0.3, x, 0, 0.9, { solid: true, round: 0.02 });
    k.box(mat('#3c7d8a', 0.5), 0.32, 0.3, 0.32, x, 1.7, 0.9);
    k.blob(x, 0.9, 1, 1);
  }
  // 駅名と電光掲示板
  k.at(3, 0.4, 0, () => {
    k.box(mat('#20262b', 0.5), 3, 0.72, 0.2, 0, 2.45, 0);
    k.plane(texMat(sign([{ t: '7:50 各駅停車　都心方面　遅れ 約 20 分', s: 40, c: '#ffb347' }, { t: '信号の確認の影響で、遅れが出ています', s: 34, c: '#7ee0a0' }], { w: 1024, h: 230, bg: '#0c0f12', fg: '#ffb347' }), { glow: 1.1 }), 2.9, 0.62, 0, 2.81, 0.105, [0, 0, 0]);
    for (const x of [-1.2, 1.2]) k.box(mat('#7d868a', 0.5), 0.05, 0.3, 0.05, x, 3.15, 0);
    k.spot('board', '遅延の案内を見る', 0, 2.4, 0.1, [0, 2.2], { reach: 3.6, look: [0, 2.7, 0] });
  });
  for (const x of [-9, 9]) k.plane(texMat(sign([{ t: 'みなみ若葉', s: 92, c: '#22333a' }, { t: 'Minami-Wakaba', s: 34, b: false, c: '#22333a' }], { w: 768, h: 256, bg: '#fbfcfb', fg: '#22333a', border: '#3c7d8a' })), 2, 0.66, x, 1.75, 3.385, [0, PI, 0]);
  [3, 4, 5, 3].forEach((p, i) => frame(k, texMat(poster(p)), 0.75, 1.05, -5 + i * 1.1, 1.5, 3.38, PI));
  k.at(6.6, 3, PI, () => vending(k, '#2f6d9f'));
  k.at(1.5, 3, PI, () => (k.box(mat('#4a90a0', 0.6), 2, 0.06, 0.42, 0, 0.42, 0, { round: 0.02, solid: true }), k.box(mat('#4a90a0', 0.6), 2, 0.4, 0.05, 0, 0.5, -0.2, { round: 0.02 }), [-0.8, 0.8].forEach((x) => k.box(steel, 0.05, 0.42, 0.36, x, 0, 0)), k.blob(0, 0, 2.6, 1)));
  // 並んでいる人
  const xs = [-10, -5, 0, 5, 10];
  for (const x of xs) {
    k.box(mat('#f2f2ee'), 0.06, 0.013, 1.5, x - 0.75, 0, -1.2);
    k.box(mat('#f2f2ee'), 0.06, 0.013, 1.5, x + 0.75, 0, -1.2);
    for (const s of [-1, 1]) for (let i = 0; i < 3; i++) {
      if (r() < 0.15) continue;
      const pose: Pose = r() < 0.6 ? 'phone' : 'stand';
      const px = x + s * 0.55;
      const pz = -1.6 + i * 0.72;
      put(k.group, people, new Person(randomLook(r, r() < 0.35 ? { bag: '#2b2f36' } : {}), pose), px, pz, (r() - 0.5) * 0.4);
      k.blob(px, pz, 0.7, 0.7);
      k.solid(px, pz, 0.36, 0.36);
    }
  }
  const lit = city(k, -7, 34, 130, 44, (_, z) => z < -20);
  k.box(mat('#b8bdb9'), 120, 1.6, 0.15, 0, -1.1, -13);
  const c = clockAt(k, -2.5, 2.7, 3.38, PI);
  k.bake();
  const cars = new Kit();
  for (const cx of [-20.2, 0, 20.2]) cars.at(cx, -4.45, 0, () => trainBody(cars));
  cars.bake();
  const train = cars.group;
  const dl = new Kit();
  const dr = new Kit();
  for (const cx of [-20.2, 0, 20.2]) for (const x of [-7.5, -2.5, 2.5, 7.5]) for (const [q, s] of [[dl, -1], [dr, 1]] as const) q.at(cx + x + 2.5, -3.06, 0, () => (q.box(mat('#c3c9cc', 0.35, 0.5), 0.64, 1.9, 0.04, s * 0.33, 0, 0), q.plane(mat('#2f4450', 0.15, 0.2), 0.36, 0.75, s * 0.33, 1.3, 0.024, [0, 0, 0])));
  dl.bake();
  dr.bake();
  train.add(dl.group, dr.group);
  k.group.add(train);
  k.spot('traindoor', '電車に乗る', 0, 1.3, -3, [0, -1.6], { reach: 2.3 });
  let come = -1;
  train.position.x = 90;
  return {
    group: k.group, solids: k.solids, spots: k.spots, people, start: { x: 7.8, z: 1.9, yaw: 1.05 }, sun: new Vector3(0.5, 0.6, -1), span: 14, indoor: 0.25, lit, clockAt: c,
    signal: (s) => {
      if (s === 'train') come = 0;
      if (s === 'train-now') (come = 9);
    },
    update: (_, dt) => {
      if (come < 0) return;
      come += dt;
      const a = Math.min(1, come / 4.2);
      train.position.x = 90 * (1 - a) ** 3;
      const o = Math.max(0, Math.min(1, (come - 4.5) / 0.9));
      dl.group.position.x = -0.6 * o;
      dr.group.position.x = 0.6 * o;
    },
  };
}
/** 電車の外側（20 m・片側 4 扉）。扉の位置は、中心の車両で x = -5, 0, 5, 10 */
function trainBody(k: Kit): void {
  const body = mat('#c9ced1', 0.32, 0.55);
  const line = mat('#2f8a78', 0.5);
  const dark = mat('#2b3338', 0.4);
  const z = 1.37;
  const doors = [-5, 0, 5, 10];
  const edges = [-9.95, ...doors.flatMap((d) => [d - 0.66, d + 0.66]), 9.95];
  for (let i = 0; i < edges.length; i += 2) {
    const a = edges[i];
    const b = edges[i + 1];
    if (b - a < 0.1) continue;
    const c = (a + b) / 2;
    k.box(body, b - a, 0.8, 0.06, c, 0, z);
    k.box(body, b - a, 0.35, 0.06, c, 1.75, z);
    k.box(line, b - a, 0.14, 0.065, c, 0.55, z);
    for (const e of [a + 0.15, b - 0.15]) k.box(body, 0.3, 1, 0.06, e, 0.78, z);
    k.plane(glass(), b - a, 0.95, c, 1.27, z, [0, 0, 0]);
    k.box(mat('#3c7f6d', 0.9), b - a - 0.5, 0.45, 0.4, c, 0.35, z - 0.35);
  }
  k.box(body, 20, 0.35, 0.08, 0, 1.92, z);
  k.box(line, 20, 0.08, 0.085, 0, 2.06, z);
  k.box(mat('#9aa1a4', 0.5, 0.4), 20, 0.25, 2.7, 0, 2.25, 0, { round: 0.1 });
  k.box(mat('#e9ecea'), 20, 2.2, 0.06, 0, 0, -1.3);
  k.floor(mat('#7d858a'), -10, 10, -1.3, 1.35, 0, 0.01);
  k.box(glow('#fbfdf8', 1), 18, 0.03, 0.2, 0, 2.18, 0);
  k.box(dark, 19.6, 0.7, 2.4, 0, -0.95, 0);
  k.box(dark, 20, 0.2, 2.7, 0, -0.2, 0);
}

// ── 満員電車 ──────────────────────────
function train(): Built {
  const k = new Kit();
  const people: Person[] = [];
  const r = seeded(63);
  const W = 1.4;
  const L = 8;
  const y = 2.25;
  k.floor(mat('#8b9296', 0.6), -L, L, -W, W);
  k.box(mat('#6f777c', 0.6), L * 2, 0.012, 0.5, 0, 0, 0);
  k.plane(mat('#f0f2ef', 0.6), L * 2, W * 2, 0, y, 0, [H, 0, 0]);
  k.box(mat('#d8dcdc'), L * 2, 0.1, W * 2 + 0.2, 0, y + 0.03, 0);
  for (const z of [-0.55, 0.55]) k.box(glow('#fdfefb', 1.2), L * 2, 0.03, 0.16, 0, y - 0.03, z);
  const wall = mat('#eceeea', 0.55);
  const steel = mat('#b9c0c3', 0.3, 0.75);
  const doors = [-7.5, -2.5, 2.5, 7.5];
  for (const s of [-1, 1]) {
    const z = s * W;
    k.box(wall, L * 2, 0.35, 0.08, 0, 1.9, z);
    k.solid(0, s * (W - 0.02), L * 2, 0.1);
    for (let i = 0; i < 3; i++) {
      const c = -5 + i * 5;
      k.box(wall, 3.7, 0.85, 0.08, c, 0, z);
      for (const e of [-1.75, 0, 1.75]) k.box(wall, 0.16, 1.1, 0.08, c + e, 0.82, z);
      k.plane(glass(), 3.6, 1.1, c, 1.38, z, [0, 0, 0]);
      k.box(mat('#3c7f6d', 0.95), 3.2, 0.16, 0.45, c, 0.32, s * (W - 0.28), { round: 0.05 });
      k.box(mat('#3c7f6d', 0.95), 3.2, 0.45, 0.1, c, 0.48, s * (W - 0.09), { round: 0.04 });
      k.solid(c, s * (W - 0.28), 3.4, 0.5);
      k.box(steel, 3.4, 0.03, 0.24, c, 1.72, s * (W - 0.2));
      k.cyl(steel, 0.016, 3.6, c, 1.83 - 1.8, s * 0.62, { rot: [0, 0, H] });
      for (const e of [-1.66, 1.66]) k.cyl(steel, 0.016, 1.75, c + e, 0.32, s * (W - 0.5));
      for (let q = 0; q < 8; q++) {
        const x = c - 1.4 + q * 0.4;
        k.box(mat('#e9e4d6', 0.8), 0.025, 0.2, 0.008, x, 1.63, s * 0.62);
        k.geo(mat('#f2f1ec', 0.5), new TorusGeometry(0.055, 0.009, 6, 16), x, 1.58, s * 0.62);
      }
      for (let q = 0; q < 4; q++) frame(k, texMat(poster(2 + ((i + q) % 4))), 0.5, 0.26, c - 1.1 + q * 0.72, 2.06, s * (W - 0.045), s < 0 ? 0 : PI);
    }
    for (const x of doors) {
      k.box(mat('#cdd2d3', 0.35, 0.5), 1.3, 1.9, 0.05, x, 0, z);
      for (const e of [-0.32, 0.32]) k.plane(mat('#9fc3d2', 0.1, 0.1), 0.42, 0.8, x + e, 1.35, s * (W - 0.03), [0, s < 0 ? 0 : PI, 0]);
      k.box(mat('#2b3338'), 0.015, 1.9, 0.056, x, 0, z);
      k.plane(texMat(sign([{ t: '次は　しおかぜ台', s: 58 }], { w: 640, h: 120, bg: '#0f1418', fg: '#8fe0ff' }), { glow: 1 }), 0.9, 0.17, x, 2.05, s * (W - 0.045), [0, s < 0 ? 0 : PI, 0]);
    }
  }
  for (const x of [-L, L]) k.box(wall, 0.08, y, W * 2, x, 0, 0, { solid: true });
  // 乗客。自分のまわり（x = -2.5 のあたり）だけ、少しすき間がある
  const add = (x: number, z: number, ry: number, pose: Pose) => {
    const p = put(k.group, people, new Person(randomLook(r, r() < 0.3 ? { bag: r() < 0.5 ? '#2b2f36' : '#3d4d63' } : {}), pose), x, z, ry);
    if (pose !== 'sit') k.solid(x, z, 0.34, 0.34);
    return p;
  };
  for (let i = 0; i < 3; i++) for (const s of [-1, 1]) for (let q = 0; q < 6; q++) add(-6.35 + i * 5 + q * 0.54, s * (W - 0.32), s < 0 ? PI : 0, 'sit');
  for (let x = -7.3; x < 7.5; x += 0.52) for (const z of [-0.62, 0.02, 0.62]) {
    const near = Math.abs(x + 2.5) < 0.75;
    if (near && z > -0.3) continue;
    if (r() < 0.2) continue;
    add(x + (r() - 0.5) * 0.1, z + (r() - 0.5) * 0.12, z < -0.3 ? 0.2 - r() * 0.4 : z > 0.3 ? PI + r() * 0.4 : r() * 6, r() < 0.45 ? 'phone' : r() < 0.7 ? 'hold' : 'stand');
  }
  k.geo(mat('#f2f1ec', 0.5), new TorusGeometry(0.055, 0.009, 6, 16), -2.2, 1.7, 0.1);
  k.box(mat('#e9e4d6', 0.8), 0.025, 0.5, 0.008, -2.2, 1.75, 0.1);
  k.spot('strap', 'つり革につかまる', -2.2, 1.7, 0.1, [-2.5, 0.4], { reach: 2.2, look: [-3.6, 1.45, -1.2] });
  k.spot('alight', '電車を降りる', -2.5, 1.25, 1.35, [-2.5, 0.6], { reach: 2 });
  k.bake();
  // 流れる街
  const out = new Kit();
  const lit = city(out, -7, 14, 95, 9, (_, z) => Math.abs(z) > 9);
  for (let i = -8; i <= 8; i++) for (const z of [-3.2, 3.2]) out.box(mat('#8a9093'), 0.18, 7, 0.18, i * 14, -3, z);
  out.floor(mat('#7c8478'), -140, 140, -110, 110, 0, -7);
  out.bake();
  const twin = out.group.clone();
  k.group.add(out.group, twin);
  let speed = 1;
  let want = 1;
  let x = 0;
  return {
    group: k.group, solids: k.solids, spots: k.spots, people, start: { x: -2.5, z: 0.45, yaw: 0.35 }, sun: new Vector3(0.4, 0.7, 1), span: 9, indoor: 0.6, lit,
    signal: (s) => {
      if (s === 'arrive') want = 0;
      if (s === 'arrive-now') speed = want = 0;
    },
    update: (t, dt, _, still) => {
      speed += (want - speed) * Math.min(1, dt * 0.7);
      x = (x + dt * 17 * speed) % 190;
      out.group.position.x = -x + 0;
      twin.position.x = -x + 190;
      if (still) return;
      people.forEach((p, i) => (p.group.rotation.z = Math.sin(t * 1.7 + (i % 5) * 0.15) * 0.022 * speed));
    },
  };
}

// ── ビルの前とロビー ──────────────────────────
function lobby(project: ProjectId): Built {
  const k = new Kit();
  const T = THEME[project];
  const people: Person[] = [];
  const r = seeded(51);
  const top = 5;
  // 外
  k.floor(texMat(stone('#aeb1ae'), { rough: 0.85 }), -40, 40, 8, 17.5, 1.8);
  k.box(mat('#c2c5c2'), 80, 0.14, 0.3, 0, -0.14, 17.6);
  k.floor(texMat(asphalt()), -60, 60, 17.7, 27, 4, -0.13);
  for (let x = -40; x < 40; x += 5) k.box(mat('#e9e9e4'), 2.4, 0.01, 0.14, x, -0.128, 22.3);
  k.floor(texMat(stone('#a2a5a3'), { rough: 0.85 }), -60, 60, 27, 32, 1.8, -0.01);
  k.solid(0, 17.7, 80, 0.3);
  for (const q of [-15, 15]) k.solid(q, 13, 0.3, 12);
  for (const q of [-14, 14]) k.solid(q, 8, 2.4, 0.3);
  const trunk = mat('#6b5341', 0.95);
  for (const x of [-12, -6.5, 6.5, 12]) {
    k.box(mat('#6a5c4a', 1), 1.1, 0.03, 1.1, x, 0, 16);
    k.cyl(trunk, 0.1, 2.4, x, 0, 16, { r2: 0.07 });
    for (let i = 0; i < 8; i++) k.geo(mat(i % 2 ? '#5d8f57' : '#4b7d4c', 0.95), new IcosahedronGeometry(0.65 + r() * 0.4, 1), x + (r() - 0.5) * 1.5, 2.8 + r() * 1.3, 16 + (r() - 0.5) * 1.5);
    k.blob(x, 16, 3.4, 3.4);
    k.solid(x, 16, 0.4, 0.4);
  }
  for (const [x, z, c] of [[-9, 20, '#c9cdd0'], [5, 20, '#2f4d74'], [17, 24.6, '#a83a32'], [-20, 24.6, '#e6e6e2']] as const) car(k, x, z, c);
  // 建物の外側
  const lit = city(k, -0.2, 30, 130, 23, (x, z) => z > 36 || Math.abs(x) > 26);
  const tower = texMat(facade(project === 'bank' ? 2 : project === 'maker' ? 1 : 3, false), { rough: 0.5 });
  tower.emissiveMap = facade(project === 'bank' ? 2 : project === 'maker' ? 1 : 3, true);
  tower.emissive.set('#fff');
  tower.emissiveIntensity = 0;
  lit.push(tower);
  k.box(tower, 26, 44, 16, 0, top + 0.6, 0, { tile: 12 });
  const cl = mat('#e3e5e3', 0.5);
  k.box(cl, 26, 0.9, 17, 0, top - 0.1, 0.4);
  k.box(mat(T.accent, 0.5), 7, 0.16, 3, 0, 3.1, 9.4);
  for (const x of [-3.2, 3.2]) k.cyl(mat('#b9c0c3', 0.3, 0.7), 0.09, 3.1, x, 0, 10.6);
  k.plane(texMat(sign([{ t: { bank: 'かわせみ第二ビル', maker: '三角精機 本社ビル', web: 'ヨヤクル スクエア' }[project], s: 88 }], { w: 1024, h: 180, bg: '#f4f5f3', fg: '#22333a' })), 5.4, 0.95, 0, 4.2, 8.92, [0, 0, 0]);
  const steel = mat('#8f989c', 0.35, 0.7);
  for (let i = 0; i <= 11; i++) {
    const x = -13 + i * (26 / 11);
    if (Math.abs(x) > 1.4) k.box(steel, 0.12, top, 0.16, x, 0, 8);
  }
  for (const s of [-1, 1]) {
    k.plane(glass(), 11.6, 3.1, s * 7.2, 1.55, 8, [0, 0, 0]);
    k.solid(s * 7.25, 8, 11.7, 0.2);
    k.box(steel, 0.12, 2.7, 0.2, s * 1.4, 0, 8);
  }
  k.plane(glass(), 26, 1.9, 0, 4.05, 8, [0, 0, 0]);
  k.box(steel, 26, 0.12, 0.16, 0, 2.7, 8);
  // 中
  k.floor(texMat(stone('#d8d5cd'), { rough: 0.22 }), -13, 13, -8, 8, 2.2, 0.002);
  k.ceil(texMat(plaster(), { color: '#f2f2ef' }), -13, 13, -8, 8, top - 0.15, 3);
  const wall = texMat(plaster(), { color: '#e7e4dc' });
  const wd = texMat(wood('#8d6a48', '#4b3422'), { rough: 0.5 });
  k.box(wd, 26, top, 0.2, 0, 0, -8.1, { solid: true });
  k.box(wall, 0.2, top, 16, -13.1, 0, 0, { solid: true });
  k.box(wall, 0.2, top, 16, 13.1, 0, 0, { solid: true });
  for (let x = -10; x <= 10; x += 4) for (const z of [-5.5, -1.5, 2.5, 6]) (k.cyl(glow('#fff6e0', 1.3), 0.2, 0.03, x, top - 0.18, z, { seg: 20 }), k.cyl(mat('#d8dad8'), 0.24, 0.02, x, top - 0.17, z, { seg: 20 }));
  for (const x of [-7, 7]) for (const z of [-4, 4.6]) (k.box(texMat(stone('#c9c5bb'), { rough: 0.35 }), 0.8, top, 0.8, x, 0, z, { solid: true }), k.blob(x, z, 2, 2));
  // 受付
  k.at(-4.4, 1.6, 0.5, () => {
    k.box(wd, 3, 1.05, 0.6, 0, 0, 0, { round: 0.02 });
    k.box(mat('#f4f3ee', 0.3), 3.1, 0.05, 0.75, 0, 1.05, 0);
    k.box(mat('#1a1e22', 0.4), 0.4, 0.28, 0.03, 0.5, 1.1, -0.1, { r: [-0.1, 0, 0] });
    k.blob(0, 0, 4, 1.8);
  });
  k.solid(-4.4, 1.6, 2.9, 1.9);
  // （受付の人と警備員は bake のあとに置く）
  frame(k, texMat(sign([{ t: 'フロアのご案内', s: 44, c: '#8fd3df' }, { t: '9F　振込システム保守室', s: 40 }, { t: '6F　ヨヤクル 開発フロア', s: 40 }, { t: '4F　業務システム課', s: 40 }, { t: '1F　受付・入館ゲート', s: 40 }], { w: 640, h: 520, bg: '#22333a', fg: '#fff', left: true })), 1.7, 1.38, 5.2, 1.75, -7.98, 0);
  // 入館ゲート
  const xs = [-2.6, -1.3, 0, 1.3, 2.6];
  for (const x of xs) {
    k.box(mat('#d6dadb', 0.3, 0.5), 0.24, 0.98, 1.5, x, 0, -1, { solid: true, round: 0.05 });
    k.box(mat('#20262a', 0.3), 0.2, 0.012, 0.3, x, 0.98, -0.5);
    k.box(glow(x === 1.3 ? '#4fe0a0' : '#58b6ff', 1.2), 0.13, 0.014, 0.13, x, 0.985, -0.5);
    k.blob(x, -1, 0.9, 2.2);
  }
  for (const s of [-1, 1]) (k.plane(glass(), 10.3, 1.15, s * 7.9, 0.6, -1, [0, 0, 0]), k.box(steel, 10.3, 0.05, 0.05, s * 7.9, 1.17, -1), k.solid(s * 7.9, -1, 10.3, 0.15));
  k.plane(texMat(sign([{ t: '1 人ずつ、入館証をかざしてお通りください', s: 46 }], { w: 1100, h: 110, bg: T.accent, fg: '#fff' })), 4.4, 0.44, 0, 2.7, -1, [0, 0, 0]);
  for (const x of [-2, 2]) k.box(steel, 0.03, top - 3, 0.03, x, 2.9, -1.02);
  const flap = new Kit();
  for (let i = 0; i < 4; i++) flap.box(mat('#ff8f5a', 0.4), 1.02, 0.55, 0.03, -1.95 + i * 1.3, 0.35, -1, { round: 0.01 });
  flap.bake();
  const shut = k.solid(0, -1, 5, 0.2);
  k.spot('gate', '入館証をかざす', 0.65, 1.02, -0.4, [0.65, 0.5], { reach: 2.1, look: [2.8, 1.45, -0.4] });
  // エレベーター
  for (const x of [-3.2, 0, 3.2]) elevator(k, x, -7.96, 0, '1F');
  k.spot('elevator', 'エレベーターに乗る', -0.95, 1.15, -7.9, [0, -6.7], { reach: 2.4 });
  plant(k, 4.6, 7, 1.5);
  plant(k, -4.6, 7, 1.5);
  plant(k, -12.2, -7.2, 1.5);
  for (const z of [3.2, 5.4]) k.at(10.6, z, z > 4 ? 0 : PI, () => (k.box(mat('#4c5a5e', 0.95), 2.2, 0.42, 0.8, 0, 0, 0, { round: 0.08, solid: true }), k.box(mat('#4c5a5e', 0.95), 2.2, 0.5, 0.22, 0, 0.35, 0.32, { round: 0.08 }), k.blob(0, 0, 3, 1.6)));
  for (const [x, z, l, a] of [[0, -8, 26, 0], [-13, 0, 16, H], [13, 0, 16, -H], [0, 9, 26, 0]]) k.edge(x, z, l, a, 0.014);
  const c = clockAt(k, -5.6, 2.6, -7.98, 0);
  k.bake();
  put(k.group, people, new Person({ ...CAST.member, jacket: '#3b4a63', card: undefined }, 'stand'), -4.9, 0.75, PI + 0.5);
  put(k.group, people, new Person(CAST.guard, 'stand'), 3.5, -0.2, PI * 0.75);
  k.solids.push({ x0: 3.3, x1: 3.7, z0: -0.4, z1: 0, on: true });
  put(k.group, people, new Person(randomLook(r), 'phone'), 9.9, 4.2, 1);
  const walkers: Person[] = [];
  const route = (p: Person, pts: { x: number; z: number }[]) => {
    p.group.position.set(pts[0].x, 0, pts[0].z);
    k.group.add(p.group);
    walkers.push(p);
    const go = () => {
      p.group.position.set(pts[0].x, 0, pts[0].z);
      p.walk(pts.slice(1), go);
    };
    go();
  };
  const look = (n: number) => randomLook(seeded(n), n % 2 ? { bag: '#2b2f36' } : { card: '#2a6fb0' });
  route(new Person(look(4), 'stand', false), [{ x: -14, z: 13 }, { x: 14.5, z: 12.4 }]);
  route(new Person(look(9), 'stand', false), [{ x: 14, z: 14.6 }, { x: -14.5, z: 14.2 }]);
  route(new Person(look(16), 'stand', false), [{ x: 12, z: 11 }, { x: 0.7, z: 10.6 }, { x: 0.6, z: 5 }, { x: -1.9, z: 1.2 }, { x: -1.9, z: -4 }, { x: -3.2, z: -7.4 }]);
  route(new Person(look(23), 'stand', false), [{ x: 3.2, z: -7.2 }, { x: 1.9, z: -3.4 }, { x: 1.9, z: 2.4 }, { x: 0.4, z: 6 }, { x: 0.2, z: 11 }, { x: -13, z: 11.6 }]);
  const auto = new Kit();
  const auto2 = new Kit();
  for (const [q, s] of [[auto, -1], [auto2, 1]] as const) (q.plane(glass(), 1.3, 2.65, s * 0.68, 1.33, 8, [0, 0, 0]), q.box(steel, 1.34, 0.08, 0.06, s * 0.68, 0, 8), q.box(steel, 0.06, 2.7, 0.06, s * 0.05, 0, 8), q.box(mat('#2f8a9a', 0.5), 0.14, 0.14, 0.012, s * 0.5, 1.3, 8), q.bake());
  k.group.add(auto.group, auto2.group, flap.group);
  let open = 0;
  let pass = 0;
  let passed = false;
  return {
    group: k.group, solids: k.solids, spots: k.spots, people: [...people, ...walkers], start: { x: 0.6, z: 15, yaw: 0.02 }, sun: new Vector3(0.45, 0.8, 1), span: 17, indoor: 0.5, lit, clockAt: c,
    signal: (s) => {
      if (s === 'gate') {
        passed = true;
        shut.on = false;
      }
    },
    update: (_, dt, eye) => {
      const near = Math.hypot(eye.x, eye.z - 8) < 3.6 || walkers.some((p) => Math.hypot(p.group.position.x, p.group.position.z - 8) < 2.2);
      open += ((near ? 1 : 0) - open) * Math.min(1, dt * 5);
      auto.group.position.x = -1.25 * open;
      auto2.group.position.x = 1.25 * open;
      pass += ((passed ? 1 : 0) - pass) * Math.min(1, dt * 6);
      flap.group.position.y = -0.95 * pass;
      flap.group.visible = pass < 0.97;
    },
  };
}
function car(k: Kit, x: number, z: number, c: string): void {
  const m = mat(c, 0.3, 0.3);
  k.at(x, z, 0, () => {
    k.box(m, 4.1, 0.62, 1.7, 0, 0.18, 0, { round: 0.2 });
    k.box(mat('#26323a', 0.15, 0.3), 2.3, 0.58, 1.5, -0.1, 0.72, 0, { round: 0.25 });
    k.box(m, 1.9, 0.06, 1.4, -0.1, 1.27, 0, { round: 0.03 });
    for (const a of [-1.3, 1.3]) for (const b of [-0.78, 0.78]) k.cyl(mat('#17191c', 0.8), 0.32, 0.2, a, 0.1, b, { rot: [H, 0, 0], seg: 18 });
    for (const b of [-0.6, 0.6]) (k.box(glow('#fff7dc', 0.8), 0.05, 0.13, 0.32, 2.04, 0.5, b), k.box(glow('#c8322a', 0.7), 0.05, 0.13, 0.32, -2.04, 0.5, b));
    k.blob(0, 0, 5, 2.6);
  }, -0.13);
}

export function build(place: Place, project: ProjectId): Built {
  switch (place) {
    case 'home': return home();
    case 'platform': return platform();
    case 'train': return train();
    case 'lobby': return lobby(project);
    default: return office(project);
  }
}
/** 使い終わった場所の形を捨てる（質感は使い回す） */
export function dropPlace(b: Built): void {
  b.group.traverse((o) => {
    if (o instanceof Mesh) (o.geometry as BufferGeometry).dispose();
  });
}
