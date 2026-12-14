/**
 * 手もとの武器（一人称のモデル）。壁にめり込まないよう、専用のシーンと専用のカメラで、世界の上に重ねて描く。
 * 4 種類の武器はどれも基本の形を組み合わせてコードで作る。歩きの揺れ・視点の遅れ・反動・装填・持ち替えも手続きで動かす。
 */
import * as THREE from 'three';
import type { WeaponId } from '../sim/weapons.ts';
import { WEAPONS, WEAPON_ORDER } from '../sim/weapons.ts';
import { flashTexture } from './textures.ts';

export const VIEWMODEL_FOV = 54;

export type ViewModelState = {
  weapon: WeaponId;
  /** 装填の進み（0 = していない、0〜1 = 進行中） */
  reload: number;
  /** 持ち替えの残り（1 → 0） */
  swap: number;
  zoom: number;
  /** 地上の水平速度（m/s）と、着地しているか */
  speed: number;
  onGround: boolean;
  vy: number;
  /** 視点の動き（rad/秒） */
  lookX: number;
  lookY: number;
  /** 横への移動（-1〜1） */
  strafe: number;
  overdrive: boolean;
  dash: boolean;
  /** 残弾の割合（光る部分の明るさ） */
  ammo: number;
  hidden: boolean;
};

type WeaponModel = {
  group: THREE.Group;
  muzzle: THREE.Object3D;
  glow: THREE.MeshBasicMaterial;
  base: THREE.Color;
  /** 装填や発射で動く部品 */
  mag?: THREE.Object3D;
  spin?: THREE.Object3D;
  slide?: THREE.Object3D;
  /** 腰だめの位置と、のぞきこんだときの位置 */
  hip: THREE.Vector3;
  ads: THREE.Vector3;
  recoilZ: number;
  recoilRot: number;
};

function mk(geo: THREE.BufferGeometry, mat: THREE.Material, parent: THREE.Object3D, sx: number, sy: number, sz: number, x = 0, y = 0, z = 0): THREE.Mesh {
  const m = new THREE.Mesh(geo, mat);
  m.scale.set(sx, sy, sz);
  m.position.set(x, y, z);
  parent.add(m);
  return m;
}

export class ViewModel {
  readonly scene = new THREE.Scene();
  readonly camera = new THREE.PerspectiveCamera(VIEWMODEL_FOV, 1, 0.01, 12);
  private readonly root = new THREE.Group();
  private readonly models = {} as Record<WeaponId, WeaponModel>;
  private readonly disposables: Array<{ dispose: () => void }> = [];
  private readonly flash: THREE.Sprite;
  private readonly flashMat: THREE.SpriteMaterial;
  private readonly flashLight: THREE.PointLight;
  private flashT = 0;
  private current: WeaponId = 'rifle';
  private bob = 0;
  private bobAmt = 0;
  private swayX = 0;
  private swayY = 0;
  private recoil = 0;
  private recoilV = 0;
  private recoilRot = 0;
  private land = 0;
  private landV = 0;
  private time = 0;
  private roll = 0;
  private readonly tmp = new THREE.Vector3();

  constructor() {
    this.scene.add(this.root);
    const key = new THREE.DirectionalLight(0xfff2e0, 2.2);
    key.position.set(-1.5, 2.5, 1.5);
    const rim = new THREE.DirectionalLight(0x58c8ff, 1.5);
    rim.position.set(2, 0.5, -2);
    this.scene.add(key, rim, new THREE.HemisphereLight(0x9cc0ff, 0x2a2030, 0.9));

    const box = this.track(new THREE.BoxGeometry(1, 1, 1));
    const cyl = this.track(new THREE.CylinderGeometry(1, 1, 1, 20));
    const cyl6 = this.track(new THREE.CylinderGeometry(1, 1, 1, 6));
    const torus = this.track(new THREE.TorusGeometry(1, 0.12, 8, 28));
    const metal = this.track(new THREE.MeshStandardMaterial({ color: 0x6b7689, metalness: 0.65, roughness: 0.38, envMapIntensity: 1.5 }));
    const dark = this.track(new THREE.MeshStandardMaterial({ color: 0x232833, metalness: 0.6, roughness: 0.5, envMapIntensity: 1.2 }));
    const pale = this.track(new THREE.MeshStandardMaterial({ color: 0xb9c3d6, metalness: 0.7, roughness: 0.3, envMapIntensity: 1.6 }));
    const glowOf = (color: number, k = 2.4): [THREE.MeshBasicMaterial, THREE.Color] => {
      const base = new THREE.Color(color).multiplyScalar(k);
      return [this.track(new THREE.MeshBasicMaterial({ color: base.clone(), toneMapped: false })), base];
    };
    /** 円柱を前後（Z）向きに寝かせて置く */
    const tube = (mat: THREE.Material, parent: THREE.Object3D, r: number, len: number, x: number, y: number, z: number, geo: THREE.BufferGeometry = cyl) => {
      const m = mk(geo, mat, parent, r, len, r, x, y, z);
      m.rotation.x = Math.PI / 2;
      return m;
    };
    /** 手（装甲の手ぶくろ）と前腕。画面の下へ伸びていく */
    const hand = (parent: THREE.Object3D, x: number, y: number, z: number) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      mk(box, dark, g, 0.07, 0.085, 0.1, 0, 0, 0);
      mk(box, metal, g, 0.075, 0.03, 0.085, 0, 0.05, -0.005);
      const arm = mk(box, dark, g, 0.085, 0.085, 0.42, 0.035, -0.09, 0.24);
      arm.rotation.set(0.42, -0.16, 0);
      const plate = mk(box, metal, g, 0.095, 0.03, 0.3, 0.04, -0.035, 0.23);
      plate.rotation.set(0.42, -0.16, 0);
      parent.add(g);
      return g;
    };

    // ---- パルスライフル
    {
      const g = new THREE.Group();
      const [glow, base] = glowOf(WEAPONS.rifle.color);
      mk(box, metal, g, 0.07, 0.1, 0.5, 0, 0, -0.1);
      mk(box, dark, g, 0.058, 0.06, 0.3, 0, -0.01, 0.28);
      mk(box, dark, g, 0.05, 0.13, 0.07, 0, -0.1, 0.09).rotation.x = 0.28;
      tube(pale, g, 0.019, 0.34, 0, 0.012, -0.5);
      tube(dark, g, 0.03, 0.1, 0, 0.012, -0.66);
      mk(box, dark, g, 0.03, 0.022, 0.34, 0, 0.066, -0.14);
      mk(box, metal, g, 0.022, 0.05, 0.03, 0, 0.098, -0.02);
      mk(box, metal, g, 0.022, 0.04, 0.025, 0, 0.092, -0.3);
      // 光るエネルギーの溝
      mk(box, glow, g, 0.074, 0.016, 0.3, 0, 0.022, -0.14);
      mk(box, glow, g, 0.012, 0.012, 0.34, 0, 0.012, -0.5).position.y = 0.036;
      mk(box, metal, g, 0.08, 0.05, 0.1, 0, -0.01, -0.36);
      const mag = new THREE.Group();
      mag.position.set(0, -0.06, -0.12);
      mk(box, dark, mag, 0.045, 0.14, 0.085, 0, -0.06, 0).rotation.x = -0.12;
      mk(box, glow, mag, 0.05, 0.016, 0.07, 0, -0.085, 0.004);
      g.add(mag);
      hand(g, 0, -0.14, 0.1);
      const muzzle = new THREE.Object3D();
      muzzle.position.set(0, 0.012, -0.73);
      g.add(muzzle);
      this.models.rifle = { group: g, muzzle, glow, base, mag, hip: new THREE.Vector3(0.2, -0.2, -0.42), ads: new THREE.Vector3(0, -0.112, -0.36), recoilZ: 0.03, recoilRot: 0.022 };
    }

    // ---- スキャッター
    {
      const g = new THREE.Group();
      const [glow, base] = glowOf(WEAPONS.scatter.color);
      mk(box, metal, g, 0.1, 0.105, 0.36, 0, 0, -0.04);
      mk(box, dark, g, 0.07, 0.07, 0.28, 0, -0.012, 0.26);
      mk(box, dark, g, 0.055, 0.13, 0.07, 0, -0.105, 0.1).rotation.x = 0.3;
      for (const x of [-0.034, 0, 0.034]) {
        tube(pale, g, 0.022, 0.42, x, 0.02 + (x === 0 ? 0.03 : 0), -0.4);
        tube(dark, g, 0.027, 0.05, x, 0.02 + (x === 0 ? 0.03 : 0), -0.6);
      }
      const slide = new THREE.Group();
      mk(box, dark, slide, 0.12, 0.06, 0.16, 0, -0.035, -0.34);
      mk(box, glow, slide, 0.125, 0.012, 0.12, 0, -0.035, -0.34);
      g.add(slide);
      mk(box, glow, g, 0.104, 0.014, 0.22, 0, 0.03, -0.04);
      mk(box, metal, g, 0.03, 0.03, 0.2, 0, 0.066, -0.04);
      hand(g, 0, -0.15, 0.11);
      const muzzle = new THREE.Object3D();
      muzzle.position.set(0, 0.03, -0.65);
      g.add(muzzle);
      this.models.scatter = { group: g, muzzle, glow, base, slide, hip: new THREE.Vector3(0.21, -0.21, -0.4), ads: new THREE.Vector3(0, -0.13, -0.34), recoilZ: 0.11, recoilRot: 0.13 };
    }

    // ---- プラズマランチャー
    {
      const g = new THREE.Group();
      // 光る面が広いので、ほかの武器より少し暗くする
      const [glow, base] = glowOf(WEAPONS.launcher.color, 1.5);
      tube(metal, g, 0.07, 0.62, 0, 0.02, -0.18);
      tube(dark, g, 0.085, 0.1, 0, 0.02, -0.5);
      tube(dark, g, 0.082, 0.14, 0, 0.02, 0.1);
      const spin = new THREE.Group();
      spin.position.set(0, 0.02, -0.2);
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        tube(glow, spin, 0.014, 0.3, Math.cos(a) * 0.078, Math.sin(a) * 0.078, 0);
      }
      g.add(spin);
      for (const z of [-0.4, -0.3, -0.12]) {
        const t = mk(torus, glow, g, 0.078, 0.078, 0.078, 0, 0.02, z);
        t.scale.z = 0.12;
      }
      tube(glow, g, 0.05, 0.02, 0, 0.02, -0.552);
      mk(box, dark, g, 0.06, 0.14, 0.08, 0, -0.1, 0.02).rotation.x = 0.24;
      mk(box, metal, g, 0.03, 0.05, 0.16, 0, 0.11, -0.08);
      mk(box, dark, g, 0.07, 0.08, 0.22, 0, -0.01, 0.28);
      hand(g, 0, -0.15, 0.04);
      const muzzle = new THREE.Object3D();
      muzzle.position.set(0, 0.02, -0.58);
      g.add(muzzle);
      this.models.launcher = { group: g, muzzle, glow, base, spin, hip: new THREE.Vector3(0.22, -0.2, -0.42), ads: new THREE.Vector3(0.04, -0.15, -0.36), recoilZ: 0.12, recoilRot: 0.1 };
    }

    // ---- レールガン
    {
      const g = new THREE.Group();
      const [glow, base] = glowOf(WEAPONS.rail.color);
      mk(box, metal, g, 0.075, 0.11, 0.36, 0, 0, 0.02);
      mk(box, dark, g, 0.06, 0.07, 0.3, 0, -0.01, 0.32);
      mk(box, dark, g, 0.05, 0.13, 0.07, 0, -0.105, 0.12).rotation.x = 0.28;
      // 上下 2 本のレールと、そのあいだを走る光
      mk(box, pale, g, 0.03, 0.022, 0.86, 0, 0.05, -0.56);
      mk(box, pale, g, 0.03, 0.022, 0.86, 0, -0.03, -0.56);
      mk(box, glow, g, 0.01, 0.05, 0.84, 0, 0.01, -0.56);
      for (let i = 0; i < 5; i++) {
        const z = -0.24 - i * 0.16;
        mk(box, dark, g, 0.05, 0.12, 0.035, 0, 0.01, z);
        mk(box, glow, g, 0.056, 0.02, 0.02, 0, 0.01, z);
      }
      tube(metal, g, 0.028, 0.2, 0, 0.11, 0.02, cyl6);
      tube(dark, g, 0.034, 0.03, 0, 0.11, -0.09);
      hand(g, 0, -0.15, 0.13);
      const muzzle = new THREE.Object3D();
      muzzle.position.set(0, 0.01, -1.0);
      g.add(muzzle);
      this.models.rail = { group: g, muzzle, glow, base, hip: new THREE.Vector3(0.2, -0.2, -0.36), ads: new THREE.Vector3(0, -0.11, -0.3), recoilZ: 0.16, recoilRot: 0.11 };
    }

    for (const id of WEAPON_ORDER) {
      const m = this.models[id];
      m.group.visible = false;
      this.root.add(m.group);
      m.group.traverse((o) => {
        o.frustumCulled = false;
      });
    }

    const tex = this.track(flashTexture());
    this.flashMat = this.track(new THREE.SpriteMaterial({ map: tex, blending: THREE.AdditiveBlending, depthWrite: false, depthTest: false, transparent: true, toneMapped: false }));
    this.flash = new THREE.Sprite(this.flashMat);
    this.flash.visible = false;
    this.flash.renderOrder = 5;
    this.root.add(this.flash);
    this.flashLight = new THREE.PointLight(0xffffff, 0, 3, 2);
    this.root.add(this.flashLight);
  }

  private track<T extends { dispose: () => void }>(x: T): T {
    this.disposables.push(x);
    return x;
  }

  setEnvironment(env: THREE.Texture): void {
    this.scene.environment = env;
  }

  setAspect(aspect: number): void {
    this.camera.aspect = aspect;
    this.camera.updateProjectionMatrix();
  }

  /** 発射の反動と、銃口の光 */
  fire(weapon: WeaponId, bright: boolean): void {
    const m = this.models[weapon];
    this.recoilV += m.recoilZ * 34;
    this.recoilRot += m.recoilRot;
    this.flashT = weapon === 'rifle' ? 0.05 : 0.09;
    const c = WEAPONS[weapon].color;
    const k = bright ? 3 : 1.4;
    this.flashMat.color.setRGB((((c >> 16) & 255) / 255) * k + 0.5, (((c >> 8) & 255) / 255) * k + 0.5, ((c & 255) / 255) * k + 0.5);
    this.flashMat.rotation = Math.random() * Math.PI * 2;
    const s = (weapon === 'rifle' ? 0.2 : weapon === 'rail' ? 0.46 : 0.34) * (0.85 + Math.random() * 0.3) * (bright ? 1 : 0.75);
    this.flash.scale.set(s, s, 1);
    this.flashLight.color.set(c);
    this.flashLight.intensity = bright ? 5 : 2.5;
  }

  /** 着地の沈みこみ */
  bump(v: number): void {
    this.landV -= Math.min(2.2, v * 0.16);
  }

  update(dt: number, s: ViewModelState): void {
    this.time += dt;
    if (s.weapon !== this.current) {
      this.models[this.current].group.visible = false;
      this.current = s.weapon;
    }
    const m = this.models[this.current];
    for (const id of WEAPON_ORDER) this.models[id].group.visible = id === this.current && !s.hidden;

    // 歩きの揺れ
    const moving = s.onGround ? Math.min(1, s.speed / 7) : 0;
    this.bobAmt += (moving - this.bobAmt) * Math.min(1, dt * 8);
    this.bob += dt * (5.5 + s.speed * 0.95) * (s.onGround ? 1 : 0.2);
    const zoomK = 1 - 0.85 * s.zoom;
    const bx = Math.sin(this.bob) * 0.011 * this.bobAmt * zoomK;
    const by = -Math.abs(Math.cos(this.bob)) * 0.012 * this.bobAmt * zoomK;

    // 視点の動きに少し遅れてついてくる
    const k = Math.min(1, dt * 9);
    const tx = THREE.MathUtils.clamp(-s.lookX * 0.012, -0.05, 0.05);
    const ty = THREE.MathUtils.clamp(s.lookY * 0.012, -0.04, 0.04);
    this.swayX += (tx - this.swayX) * k;
    this.swayY += (ty - this.swayY) * k;
    this.roll += (-s.strafe * 0.05 - this.roll) * Math.min(1, dt * 7);

    // 反動（ばねで戻る）
    // コマ落ちしても暴れないように、細かく刻んで進める
    const steps = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / steps;
    for (let i = 0; i < steps; i++) {
      this.recoilV += (-this.recoil * 190 - this.recoilV * 17) * h;
      this.recoil += this.recoilV * h;
      this.landV += (-this.land * 120 - this.landV * 13) * h;
      this.land += this.landV * h;
    }
    this.recoilRot += (0 - this.recoilRot) * Math.min(1, dt * 11);

    const idleX = Math.sin(this.time * 1.1) * 0.0022 * zoomK;
    const idleY = Math.sin(this.time * 1.7) * 0.003 * zoomK;
    const air = s.onGround ? 0 : THREE.MathUtils.clamp(-s.vy * 0.004, -0.03, 0.035);

    const g = m.group;
    this.tmp.copy(m.hip).lerp(m.ads, s.zoom);
    // 持ち替え: 下から上がってくる
    const swap = s.swap * s.swap;
    // 装填: いったん下げて傾け、戻す
    const rl = s.reload > 0 ? Math.sin(Math.min(1, s.reload) * Math.PI) : 0;
    const rl2 = s.reload > 0 ? Math.sin(Math.min(1, s.reload) * Math.PI * 2) : 0;
    g.position.set(
      this.tmp.x + bx + idleX + this.swayX * 0.6 + rl * 0.02,
      this.tmp.y + by + idleY + this.swayY * 0.6 + this.land * 0.02 + air - swap * 0.34 - rl * 0.085,
      this.tmp.z + this.recoil + (s.dash ? 0.03 : 0),
    );
    g.rotation.set(
      this.recoilRot + this.swayY * 1.4 - swap * 0.9 + rl * 0.42 + this.land * 0.02,
      this.swayX * 1.6 + rl * 0.3 + (1 - s.zoom) * 0.02,
      this.roll * zoomK + rl * 0.5 + rl2 * 0.05 + (s.dash ? -0.12 : 0),
    );

    if (m.mag) {
      // 弾倉を抜いて、差しなおす
      const out = s.reload > 0 ? Math.sin(Math.min(1, Math.max(0, (s.reload - 0.15) / 0.6)) * Math.PI) : 0;
      m.mag.position.y = -0.06 - out * 0.22;
      m.mag.rotation.x = out * 0.5;
    }
    if (m.spin) m.spin.rotation.z += dt * (2 + (s.reload > 0 ? 16 : 0) + Math.abs(this.recoilV) * 3);
    if (m.slide) {
      const pump = Math.max(0, Math.sin(Math.min(1, Math.abs(this.recoil) * 22) * Math.PI)) * 0.06 + (s.reload > 0 ? Math.abs(rl2) * 0.07 : 0);
      m.slide.position.z = pump;
    }

    // 光る部分: 残弾が少ないと暗くなり、オーバードライブ中は白く脈打つ
    const lum = (0.35 + 0.65 * s.ammo) * (s.reload > 0 ? 0.3 + 0.7 * s.reload : 1);
    m.glow.color.copy(m.base).multiplyScalar(lum * (s.overdrive ? 1.6 + 0.5 * Math.sin(this.time * 18) : 1));

    if (this.flashT > 0) {
      this.flashT -= dt;
      this.flash.visible = !s.hidden;
      m.muzzle.getWorldPosition(this.tmp);
      this.flash.position.copy(this.tmp);
      this.flashLight.position.copy(this.tmp);
      if (this.flashT <= 0) {
        this.flash.visible = false;
        this.flashLight.intensity = 0;
      }
    } else if (this.flash.visible) this.flash.visible = false;
  }

  /**
   * 銃口の位置を世界の座標で返す（曳光弾の出どころ）。
   * 武器は別のカメラで描いているので、画面上で同じ場所に見えるよう、世界のカメラの画角に合わせて換算する。
   */
  muzzleWorld(main: THREE.PerspectiveCamera, out: THREE.Vector3): THREE.Vector3 {
    const m = this.models[this.current];
    this.root.updateMatrixWorld(true);
    m.muzzle.getWorldPosition(out);
    const k = Math.tan(THREE.MathUtils.degToRad(main.fov) / 2) / Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
    // 近すぎるときは、画面上の位置を保ったまま少し前に出す
    const z = Math.min(out.z, -0.55);
    const r = z / out.z;
    out.x *= k * r;
    out.y *= k * r;
    out.z = z;
    return out.applyMatrix4(main.matrixWorld);
  }

  dispose(): void {
    for (const d of this.disposables) d.dispose();
  }
}
