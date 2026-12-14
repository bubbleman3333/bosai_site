/** 敵のモデル。基本の形（箱・球・円柱・円すい・輪）を組み合わせてコードで作り、歩行や回転も手続きで動かす。 */
import * as THREE from 'three';
import type { EnemyKind } from '../sim/defs.ts';
import { ENEMIES } from '../sim/defs.ts';
import type { Enemy } from '../sim/world.ts';

export class ModelLib {
  readonly box = new THREE.BoxGeometry(1, 1, 1);
  readonly sphere = new THREE.SphereGeometry(1, 20, 14);
  readonly ico = new THREE.IcosahedronGeometry(1, 0);
  readonly ico2 = new THREE.IcosahedronGeometry(1, 2);
  readonly cyl = new THREE.CylinderGeometry(1, 1, 1, 16);
  readonly cone = new THREE.ConeGeometry(1, 1, 10);
  readonly torus = new THREE.TorusGeometry(1, 0.07, 8, 32);
  readonly torusThick = new THREE.TorusGeometry(1, 0.16, 8, 40);
  readonly armor = new THREE.MeshStandardMaterial({ color: 0x566175, metalness: 0.62, roughness: 0.4, envMapIntensity: 1.4 });
  readonly armorFlat = new THREE.MeshStandardMaterial({ color: 0x4d5669, metalness: 0.62, roughness: 0.44, envMapIntensity: 1.4, flatShading: true });
  readonly dark = new THREE.MeshStandardMaterial({ color: 0x1d222c, metalness: 0.6, roughness: 0.55 });
  private accents = new Map<number, THREE.MeshStandardMaterial>();

  accent(color: number): THREE.MeshStandardMaterial {
    let m = this.accents.get(color);
    if (!m) {
      m = new THREE.MeshStandardMaterial({ color, metalness: 0.55, roughness: 0.4, emissive: color, emissiveIntensity: 0.45, envMapIntensity: 1.2 });
      this.accents.set(color, m);
    }
    return m;
  }

  dispose(): void {
    for (const g of [this.box, this.sphere, this.ico, this.ico2, this.cyl, this.cone, this.torus, this.torusThick]) g.dispose();
    for (const m of [this.armor, this.armorFlat, this.dark, ...this.accents.values()]) m.dispose();
  }
}

export type EnemyView = {
  root: THREE.Group;
  kind: EnemyKind;
  /** 被弾で白く光らせる装甲（敵ごとの複製） */
  body: THREE.MeshStandardMaterial;
  /** 目・弱点の光（敵ごとの複製。攻撃の予告で明るくなる） */
  glow: THREE.MeshBasicMaterial;
  base: THREE.Color;
  parts: Record<string, THREE.Object3D>;
  legs: THREE.Object3D[];
  walk: number;
  lastX: number;
  lastZ: number;
};

function mk(geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, sx: number, sy: number, sz: number, x = 0, y = 0, z = 0, shadow = true): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  m.castShadow = shadow;
  parent.add(m);
  return m;
}

const ICO_DIRS: Array<[number, number, number]> = (() => {
  const t = (1 + Math.sqrt(5)) / 2;
  const v: Array<[number, number, number]> = [
    [-1, t, 0],
    [1, t, 0],
    [-1, -t, 0],
    [1, -t, 0],
    [0, -1, t],
    [0, 1, t],
    [0, -1, -t],
    [0, 1, -t],
    [t, 0, -1],
    [t, 0, 1],
    [-t, 0, -1],
    [-t, 0, 1],
  ];
  return v.map(([x, y, z]) => {
    const l = Math.hypot(x, y, z);
    return [x / l, y / l, z / l] as [number, number, number];
  });
})();

const UP = new THREE.Vector3(0, 1, 0);
const tmpV = new THREE.Vector3();

export function createEnemyView(kind: EnemyKind, lib: ModelLib): EnemyView {
  const def = ENEMIES[kind];
  const root = new THREE.Group();
  const body = (kind === 'bomber' || kind === 'boss' ? lib.armorFlat : lib.armor).clone();
  const base = new THREE.Color(def.color).multiplyScalar(2.6);
  const glow = new THREE.MeshBasicMaterial({ color: base.clone(), toneMapped: false });
  const accent = lib.accent(def.color);
  const parts: Record<string, THREE.Object3D> = {};
  const legs: THREE.Object3D[] = [];
  const v: EnemyView = { root, kind, body, glow, base, parts, legs, walk: Math.random() * 6, lastX: 0, lastZ: 0 };

  if (kind === 'drone') {
    mk(lib.sphere, body, root, 0.55, 0.42, 0.55);
    parts.ring = mk(lib.torus, accent, root, 0.74, 0.74, 0.74);
    parts.ring.rotation.x = Math.PI / 2;
    mk(lib.sphere, glow, root, 0.2, 0.2, 0.14, 0, 0, -0.46, false);
    for (const s of [-1, 1]) {
      mk(lib.box, body, root, 0.46, 0.08, 0.24, s * 0.66, 0.04, 0.08);
      mk(lib.sphere, glow, root, 0.07, 0.07, 0.07, s * 0.72, 0.04, 0.24, false);
    }
    mk(lib.cyl, lib.dark, root, 0.015, 0.4, 0.015, 0, 0.55, 0.1, false);
  } else if (kind === 'crawler') {
    mk(lib.sphere, body, root, 0.6, 0.36, 0.8, 0, 0.62, 0);
    mk(lib.box, accent, root, 0.66, 0.1, 0.5, 0, 0.93, 0.08);
    mk(lib.box, accent, root, 0.44, 0.08, 0.3, 0, 0.98, 0.42);
    const head = new THREE.Group();
    head.position.set(0, 0.72, -0.74);
    root.add(head);
    parts.head = head;
    mk(lib.box, body, head, 0.44, 0.3, 0.36);
    for (const s of [-1, 1]) {
      mk(lib.sphere, glow, head, 0.09, 0.09, 0.07, s * 0.13, 0.09, -0.19, false);
      const jaw = mk(lib.cone, lib.dark, head, 0.07, 0.42, 0.07, s * 0.2, -0.12, -0.34);
      jaw.rotation.x = -Math.PI / 2;
      jaw.rotation.z = s * 0.25;
      parts[s < 0 ? 'jawL' : 'jawR'] = jaw;
    }
    for (const s of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        const hip = new THREE.Group();
        hip.position.set(s * 0.45, 0.62, -0.42 + i * 0.42);
        root.add(hip);
        const up = mk(lib.box, lib.dark, hip, 0.62, 0.09, 0.1, s * 0.3, 0.2, 0);
        up.rotation.z = s * 0.6;
        const low = mk(lib.box, lib.dark, hip, 0.07, 0.86, 0.08, s * 0.62, -0.02, 0);
        low.rotation.z = s * -0.16;
        mk(lib.sphere, accent, hip, 0.08, 0.08, 0.08, s * 0.56, 0.38, 0, false);
        legs.push(hip);
      }
    }
  } else if (kind === 'gunner') {
    for (const s of [-1, 1]) {
      const hip = new THREE.Group();
      hip.position.set(s * 0.22, 1.02, 0);
      root.add(hip);
      mk(lib.box, lib.dark, hip, 0.2, 0.55, 0.26, 0, -0.27, 0);
      mk(lib.box, body, hip, 0.22, 0.5, 0.3, 0, -0.76, 0.02);
      mk(lib.box, lib.dark, hip, 0.24, 0.1, 0.42, 0, -0.97, -0.06);
      legs.push(hip);
    }
    const torso = new THREE.Group();
    torso.position.y = 1.05;
    root.add(torso);
    parts.torso = torso;
    mk(lib.box, lib.dark, torso, 0.6, 0.24, 0.36, 0, 0.02, 0);
    mk(lib.box, body, torso, 0.82, 0.74, 0.5, 0, 0.5, 0);
    mk(lib.box, accent, torso, 0.5, 0.34, 0.06, 0, 0.56, -0.27);
    mk(lib.box, lib.dark, torso, 0.5, 0.5, 0.2, 0, 0.5, 0.33);
    for (const s of [-1, 1]) mk(lib.sphere, accent, torso, 0.24, 0.22, 0.24, s * 0.52, 0.78, 0);
    mk(lib.box, body, torso, 0.36, 0.32, 0.4, 0, 1.03, 0);
    mk(lib.box, glow, torso, 0.3, 0.08, 0.05, 0, 1.05, -0.21, false);
    const gun = mk(lib.cyl, lib.dark, torso, 0.1, 0.95, 0.1, 0.52, 0.4, -0.45);
    gun.rotation.x = Math.PI / 2;
    mk(lib.box, body, torso, 0.2, 0.26, 0.4, 0.52, 0.42, -0.1);
    mk(lib.sphere, glow, torso, 0.1, 0.1, 0.1, 0.52, 0.4, -0.95, false);
    mk(lib.box, body, torso, 0.16, 0.6, 0.2, -0.54, 0.4, 0);
  } else if (kind === 'bomber') {
    mk(lib.ico, body, root, 0.52, 0.52, 0.52);
    for (const [x, y, z] of ICO_DIRS) {
      const sp = mk(lib.cone, accent, root, 0.09, 0.34, 0.09, x * 0.62, y * 0.62, z * 0.62);
      sp.quaternion.setFromUnitVectors(UP, tmpV.set(x, y, z));
    }
    const r1 = mk(lib.torus, glow, root, 0.56, 0.56, 0.56, 0, 0, 0, false);
    r1.rotation.x = Math.PI / 2;
    mk(lib.torus, glow, root, 0.56, 0.56, 0.56, 0, 0, 0, false);
  } else if (kind === 'sniper') {
    for (let i = 0; i < 3; i++) {
      const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
      const leg = mk(lib.box, lib.dark, root, 0.07, 1.62, 0.07, Math.cos(a) * 0.36, 0.72, Math.sin(a) * 0.36);
      leg.rotation.z = -Math.cos(a) * 0.48;
      leg.rotation.x = Math.sin(a) * 0.48;
      mk(lib.sphere, accent, root, 0.09, 0.05, 0.09, Math.cos(a) * 0.74, 0.04, Math.sin(a) * 0.74, false);
    }
    mk(lib.cyl, body, root, 0.17, 0.9, 0.17, 0, 1.75, 0);
    mk(lib.torus, accent, root, 0.24, 0.24, 0.24, 0, 1.5, 0).rotation.x = Math.PI / 2;
    const head = new THREE.Group();
    head.position.set(0, 2.25, 0);
    root.add(head);
    parts.head = head;
    mk(lib.box, body, head, 0.34, 0.32, 0.62, 0, 0, 0);
    const barrel = mk(lib.cyl, lib.dark, head, 0.055, 1.3, 0.055, 0, -0.06, -0.9);
    barrel.rotation.x = Math.PI / 2;
    mk(lib.sphere, glow, head, 0.07, 0.07, 0.07, 0, -0.06, -1.56, false);
    mk(lib.sphere, glow, head, 0.17, 0.17, 0.17, 0, 0.09, -0.12, false);
    mk(lib.box, accent, head, 0.05, 0.3, 0.5, 0.2, 0.06, 0.1);
    mk(lib.box, accent, head, 0.05, 0.3, 0.5, -0.2, 0.06, 0.1);
  } else if (kind === 'tank') {
    for (const s of [-1, 1]) {
      mk(lib.box, lib.dark, root, 0.62, 0.82, 3.3, s * 1.28, 0.41, 0);
      mk(lib.box, accent, root, 0.08, 0.14, 3.0, s * 1.62, 0.62, 0);
    }
    mk(lib.box, body, root, 2.2, 0.9, 3.0, 0, 1.08, 0);
    const slope = mk(lib.box, body, root, 2.1, 0.5, 0.9, 0, 1.2, -1.5);
    slope.rotation.x = 0.6;
    const turret = new THREE.Group();
    turret.position.y = 1.55;
    root.add(turret);
    parts.turret = turret;
    mk(lib.cyl, body, turret, 0.98, 0.72, 0.98, 0, 0.36, 0);
    const barrel = mk(lib.cyl, lib.dark, turret, 0.15, 1.7, 0.15, 0, 0.4, -1.5);
    barrel.rotation.x = Math.PI / 2;
    for (const s of [-1, 1]) {
      mk(lib.box, accent, turret, 0.62, 0.52, 1.05, s * 1.12, 0.85, -0.1);
      mk(lib.box, glow, turret, 0.5, 0.4, 0.05, s * 1.12, 0.85, -0.64, false);
    }
    // 背の上の炉（弱点）
    mk(lib.cyl, lib.dark, turret, 0.42, 0.5, 0.42, 0, 0.9, 0.3);
    mk(lib.sphere, glow, turret, 0.46, 0.46, 0.46, 0, 1.3, 0.3, false);
    parts.reactor = mk(lib.torus, accent, turret, 0.62, 0.62, 0.62, 0, 1.3, 0.3);
    parts.reactor.rotation.x = Math.PI / 2;
  } else {
    // ボス: 装甲の球 + 前面の「目」（絞りが開くと弱点が見える）+ 回る輪
    mk(lib.ico2, body, root, 3.0, 3.0, 3.0);
    mk(lib.torusThick, accent, root, 1.75, 1.75, 1.75, 0, 0, -2.45);
    mk(lib.sphere, glow, root, 1.3, 1.3, 0.55, 0, 0, -2.35, false);
    const shutters = new THREE.Group();
    shutters.position.z = -2.95;
    root.add(shutters);
    parts.shutters = shutters;
    for (let i = 0; i < 8; i++) {
      const piv = new THREE.Group();
      piv.rotation.z = (i / 8) * Math.PI * 2;
      shutters.add(piv);
      const plate = mk(lib.box, lib.armor, piv, 1.25, 1.7, 0.14, 0, 0.78, 0);
      plate.userData.home = 0.78;
      legs.push(plate);
    }
    for (let i = 0; i < 2; i++) {
      const ring = mk(lib.torusThick, accent, root, 4.4 + i * 0.7, 4.4 + i * 0.7, 4.4 + i * 0.7);
      parts[`ring${i}`] = ring;
    }
    for (const s of [-1, 1]) {
      const pod = new THREE.Group();
      pod.position.set(s * 2.9, -0.6, -0.9);
      root.add(pod);
      mk(lib.box, lib.armor, pod, 1.0, 1.1, 2.2);
      const b = mk(lib.cyl, lib.dark, pod, 0.2, 1.4, 0.2, 0, 0, -1.5);
      b.rotation.x = Math.PI / 2;
      mk(lib.sphere, glow, pod, 0.24, 0.24, 0.24, 0, 0, -2.2, false);
    }
    const em = mk(lib.cone, lib.armor, root, 1.2, 1.6, 1.2, 0, -3.3, 0);
    em.rotation.x = Math.PI;
    mk(lib.sphere, glow, root, 0.5, 0.5, 0.5, 0, -4.1, 0, false);
    for (const [x, y, z] of ICO_DIRS) {
      if (z < -0.6) continue;
      const sp = mk(lib.cone, accent, root, 0.3, 1.3, 0.3, x * 3.3, y * 3.3, z * 3.3);
      sp.quaternion.setFromUnitVectors(UP, tmpV.set(x, y, z));
    }
  }
  return v;
}

const white = new THREE.Color(3, 3, 3);

/** 敵の位置・向き・動きをモデルに映す */
export function animateEnemy(v: EnemyView, e: Enemy, time: number, dt: number, spawnTime: number): void {
  const r = v.root;
  r.position.set(e.pos.x, e.pos.y, e.pos.z);
  r.rotation.y = e.yaw;
  const sp = Math.hypot(e.pos.x - v.lastX, e.pos.z - v.lastZ) / Math.max(dt, 1e-4);
  v.lastX = e.pos.x;
  v.lastZ = e.pos.z;
  // 出現: 下から伸びあがるように現れる
  const s = e.spawnT > 0 ? Math.max(0.02, 1 - e.spawnT / spawnTime) : 1;
  const ease = 1 - (1 - s) * (1 - s);
  r.scale.setScalar(ease);
  const flash = Math.max(0, e.flash) / 0.12;
  v.body.emissive.setRGB(flash * 2.2, flash * 2.2, flash * 2.2);
  const tell = e.tell;
  v.glow.color.copy(v.base).multiplyScalar(0.8 + tell * 2.4).lerp(white, tell * tell * 0.55 + (e.spawnT > 0 ? 0.6 : 0));

  switch (v.kind) {
    case 'drone': {
      v.parts.ring.rotation.z = time * 4 + e.seed * 10;
      r.rotation.x = Math.sin(time * 2 + e.seed * 20) * 0.08 + Math.min(0.3, sp * 0.03);
      r.rotation.z = Math.cos(time * 1.7 + e.seed * 30) * 0.1;
      break;
    }
    case 'crawler': {
      v.walk += dt * (4 + sp * 2.4);
      const air = e.state === 2;
      for (let i = 0; i < v.legs.length; i++) {
        const leg = v.legs[i];
        const ph = v.walk + (i % 2 ? Math.PI : 0) + Math.floor(i / 3) * 0.6;
        leg.rotation.y = air ? 0.5 * (i < 3 ? 1 : -1) : Math.sin(ph) * 0.45;
        leg.rotation.x = air ? 0 : Math.max(0, Math.cos(ph)) * 0.22;
      }
      const bite = e.state === 1 ? e.tell : 0;
      v.parts.jawL.rotation.z = -0.25 - bite * 0.7;
      v.parts.jawR.rotation.z = 0.25 + bite * 0.7;
      v.parts.head.rotation.x = -bite * 0.35 + (air ? -0.4 : 0);
      r.position.y += Math.abs(Math.sin(v.walk * 2)) * 0.04;
      r.rotation.x = air ? -0.35 : 0;
      break;
    }
    case 'gunner': {
      v.walk += dt * sp * 2.2;
      const sw = Math.min(1, sp / 2);
      v.legs[0].rotation.x = Math.sin(v.walk) * 0.6 * sw;
      v.legs[1].rotation.x = -Math.sin(v.walk) * 0.6 * sw;
      v.parts.torso.position.y = 1.05 + Math.abs(Math.sin(v.walk)) * 0.04 * sw;
      v.parts.torso.rotation.x = -0.05 - (e.state === 2 ? 0.06 * Math.sin(time * 40) : 0);
      break;
    }
    case 'bomber': {
      const armed = e.state === 1;
      const pulse = armed ? (Math.sin(time * 50) > 0 ? 1 : 0.2) : 0.5 + 0.5 * Math.sin(time * 6 + e.seed * 9);
      v.body.emissive.setRGB(flash * 2.2 + pulse * (armed ? 2.4 : 0.35), flash * 2.2, flash * 2.2);
      r.rotation.x = time * 1.3 + e.seed * 7;
      r.scale.multiplyScalar(armed ? 1 + 0.12 * Math.sin(time * 50) : 1);
      break;
    }
    case 'sniper': {
      const h = v.parts.head;
      if (e.state === 1) {
        // 照準の向きに頭を傾ける
        h.rotation.x = Math.asin(Math.max(-1, Math.min(1, e.aim.y)));
      } else h.rotation.x *= 1 - Math.min(1, dt * 6);
      break;
    }
    case 'tank': {
      v.parts.reactor.rotation.z = time * 2.5;
      const stomp = e.state === 3 ? e.tell : 0;
      r.position.y += stomp * 0.5 + (sp > 0.2 ? Math.sin(time * 30) * 0.012 : 0);
      r.rotation.x = stomp * -0.08;
      break;
    }
    case 'boss': {
      const fast = e.phase === 2 ? 2 : 1;
      v.parts.ring0.rotation.set(time * 0.7 * fast, time * 0.4 * fast, 0);
      v.parts.ring1.rotation.set(Math.PI / 2 + time * 0.3 * fast, 0, time * 0.9 * fast);
      for (const plate of v.legs) plate.position.y = (plate.userData.home as number) + e.open * 1.25;
      v.parts.shutters.rotation.z = time * 0.2 + e.open * 0.6;
      if (e.phase === 2) v.glow.color.lerp(white, 0.25 + 0.2 * Math.sin(time * 9));
      r.rotation.z = Math.sin(time * 0.6) * 0.05;
      break;
    }
  }
}

export function disposeEnemyView(v: EnemyView): void {
  v.body.dispose();
  v.glow.dispose();
}
