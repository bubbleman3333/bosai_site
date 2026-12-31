/** 部屋を組み立てる道具。同じ質感の形は 1 つにまとめて描く（描画の回数をおさえる） */
import { BoxGeometry, BufferGeometry, CylinderGeometry, DoubleSide, Euler, Float32BufferAttribute, Group, Matrix4, Mesh, MeshBasicMaterial, MeshStandardMaterial, PlaneGeometry, Quaternion, SphereGeometry, Vector3, type Material, type Texture } from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { blobTex, edgeTex } from './textures.ts';

/** 通れない場所（上から見た四角） */
export type Solid = { x0: number; x1: number; z0: number; z1: number; on: boolean };
/** 使える場所 */
export type Spot = { id: string; label: string; at: Vector3; reach: number; stand: { x: number; z: number }; seat?: { x: number; z: number; y: number }; look?: Vector3 };

const mats = new Map<string, MeshStandardMaterial>();
export function mat(color: string, rough = 0.8, metal = 0): MeshStandardMaterial {
  const k = `${color}|${rough}|${metal}`;
  let m = mats.get(k);
  if (!m) mats.set(k, (m = new MeshStandardMaterial({ color, roughness: rough, metalness: metal })));
  return m;
}
export function texMat(map: Texture, o: { rough?: number; glow?: number; color?: string } = {}): MeshStandardMaterial {
  const k = `${map.uuid}|${o.rough}|${o.glow}|${o.color}`;
  let m = mats.get(k);
  if (!m) {
    m = new MeshStandardMaterial({ map: o.glow ? null : map, roughness: o.rough ?? 0.85, color: o.glow ? '#000' : (o.color ?? '#fff') });
    if (o.glow) {
      m.emissiveMap = map;
      m.emissive.set('#fff');
      m.emissiveIntensity = o.glow;
    }
    mats.set(k, m);
  }
  return m;
}
export const glow = (color: string, k = 1) => {
  const m = mat(color, 0.6, 0.001 * k);
  m.emissive.set(color);
  m.emissiveIntensity = k;
  return m;
};
let glassMat: MeshStandardMaterial | null = null;
export const glass = () => (glassMat ??= new MeshStandardMaterial({ color: '#cfe4ea', roughness: 0.08, metalness: 0.1, transparent: true, opacity: 0.2, side: DoubleSide, depthWrite: false }));
let blobMat: MeshBasicMaterial | null = null;
let edgeMat: MeshBasicMaterial | null = null;
const shade = (t: Texture) => new MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 });
export function dropMaterials(): void {
  for (const m of [...mats.values(), glassMat, blobMat, edgeMat]) m?.dispose();
  mats.clear();
  glassMat = blobMat = edgeMat = null;
}

const V = new Vector3();
export class Kit {
  readonly group = new Group();
  readonly solids: Solid[] = [];
  readonly spots: Spot[] = [];
  private readonly bins = new Map<Material, BufferGeometry[]>();
  private m = new Matrix4();

  /** 位置と向きをずらして、家具をひとまとまりで置く */
  at(x: number, z: number, ry: number, fn: () => void, y = 0): void {
    const keep = this.m;
    this.m = keep.clone().multiply(new Matrix4().makeRotationY(ry).setPosition(x, y, z));
    fn();
    this.m = keep;
  }
  pos(x: number, y: number, z: number): Vector3 {
    return new Vector3(x, y, z).applyMatrix4(this.m);
  }
  geo(m: Material, g: BufferGeometry, x = 0, y = 0, z = 0, r: [number, number, number] = [0, 0, 0]): void {
    const n = g.index ? g.toNonIndexed() : g;
    n.applyMatrix4(new Matrix4().compose(new Vector3(x, y, z), new Quaternion().setFromEuler(new Euler(...r)), new Vector3(1, 1, 1)).premultiply(this.m));
    for (const k of Object.keys(n.attributes)) if (!['position', 'normal', 'uv'].includes(k)) n.deleteAttribute(k);
    n.clearGroups();
    (this.bins.get(m) ?? this.bins.set(m, []).get(m)!).push(n);
  }
  /** 直方体。y は底の高さ。solid なら通れない */
  box(m: Material, w: number, h: number, d: number, x: number, y: number, z: number, o: { solid?: boolean; round?: number; r?: [number, number, number]; tile?: number } = {}): void {
    const g = o.round ? new RoundedBoxGeometry(w, h, d, 2, Math.min(o.round, w / 2.01, h / 2.01, d / 2.01)) : new BoxGeometry(w, h, d);
    if (o.tile) tileBox(g, w, h, d, o.tile);
    this.geo(m, g, x, y + h / 2, z, o.r);
    if (o.solid) this.solid(x, z, w, d);
  }
  solid(x: number, z: number, w: number, d: number): Solid {
    const a = V.set(x - w / 2, 0, z - d / 2).applyMatrix4(this.m).clone();
    const b = V.set(x + w / 2, 0, z + d / 2).applyMatrix4(this.m).clone();
    const s = { x0: Math.min(a.x, b.x), x1: Math.max(a.x, b.x), z0: Math.min(a.z, b.z), z1: Math.max(a.z, b.z), on: true };
    this.solids.push(s);
    return s;
  }
  cyl(m: Material, r: number, h: number, x: number, y: number, z: number, o: { r2?: number; seg?: number; rot?: [number, number, number] } = {}): void {
    this.geo(m, new CylinderGeometry(o.r2 ?? r, r, h, o.seg ?? 16), x, y + h / 2, z, o.rot);
  }
  ball(m: Material, r: number, x: number, y: number, z: number, seg = 12): void {
    this.geo(m, new SphereGeometry(r, seg, Math.ceil(seg * 0.7)), x, y, z);
  }
  /** 床・天井・壁の板。tile = 模様 1 枚の大きさ（m） */
  plane(m: Material, w: number, h: number, x: number, y: number, z: number, r: [number, number, number], tile = 0): void {
    const g = new PlaneGeometry(w, h);
    if (tile) {
      const uv = g.attributes.uv;
      for (let i = 0; i < uv.count; i++) uv.setXY(i, (uv.getX(i) * w) / tile, (uv.getY(i) * h) / tile);
    }
    this.geo(m, g, x, y, z, r);
  }
  floor(m: Material, x0: number, x1: number, z0: number, z1: number, tile = 1, y = 0): void {
    this.plane(m, x1 - x0, z1 - z0, (x0 + x1) / 2, y, (z0 + z1) / 2, [-Math.PI / 2, 0, 0], tile);
  }
  ceil(m: Material, x0: number, x1: number, z0: number, z1: number, y: number, tile = 0.6): void {
    this.plane(m, x1 - x0, z1 - z0, (x0 + x1) / 2, y, (z0 + z1) / 2, [Math.PI / 2, 0, 0], tile);
    // 太陽の光が天井を抜けないようにするふた
    this.box(mat('#d8dcdc'), x1 - x0, 0.1, z1 - z0, (x0 + x1) / 2, y + 0.02, (z0 + z1) / 2);
  }
  /** 足もとの影 */
  blob(x: number, z: number, w: number, d: number, y = 0.012): void {
    this.plane((blobMat ??= shade(blobTex())), w, d, x, y, z, [-Math.PI / 2, 0, 0]);
  }
  /** 壁ぎわの影。壁の線の中心・長さ・部屋の内側の向き（0 = +z 側, π = -z 側） */
  edge(x: number, z: number, len: number, ry: number, y = 0.011): void {
    this.at(x, z, ry, () => this.plane((edgeMat ??= shade(edgeTex())), len, 0.7, 0, 0, 0.35, [-Math.PI / 2, 0, 0]), y);
  }
  spot(id: string, label: string, x: number, y: number, z: number, stand: [number, number], o: { reach?: number; seat?: [number, number, number]; look?: [number, number, number] } = {}): void {
    const s = this.pos(stand[0], 0, stand[1]);
    const seat = o.seat && this.pos(o.seat[0], o.seat[1], o.seat[2]);
    this.spots.push({ id, label, at: this.pos(x, y, z), reach: o.reach ?? 1.9, stand: { x: s.x, z: s.z }, seat: seat && { x: seat.x, y: seat.y, z: seat.z }, look: o.look && this.pos(...o.look) });
  }
  /** ためた形を 1 つにまとめて group に入れる */
  bake(): void {
    for (const [m, list] of this.bins) {
      const g = mergeGeometries(list, false);
      for (const x of list) x.dispose();
      const mesh = new Mesh(g, m);
      const flat = m === glassMat || m === blobMat || m === edgeMat;
      mesh.castShadow = !flat;
      mesh.receiveShadow = !flat;
      if (flat) mesh.renderOrder = m === glassMat ? 3 : 1;
      this.group.add(mesh);
    }
    this.bins.clear();
  }
}
/** ビルの壁など、大きさに合わせて模様をくり返す */
function tileBox(g: BufferGeometry, w: number, h: number, d: number, tile: number): void {
  const uv = g.attributes.uv;
  const n = g.attributes.normal;
  const out: number[] = [];
  for (let i = 0; i < uv.count; i++) {
    const side = Math.abs(n.getX(i)) > 0.5;
    const top = Math.abs(n.getY(i)) > 0.5;
    out.push(top ? 0 : (uv.getX(i) * Math.max(1, Math.round((side ? d : w) / tile))), top ? 0 : uv.getY(i) * Math.max(1, Math.round(h / tile)));
  }
  g.setAttribute('uv', new Float32BufferAttribute(out, 2));
}
