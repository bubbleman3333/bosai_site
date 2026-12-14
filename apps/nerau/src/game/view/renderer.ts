/**
 * 描画の本体。世界（シミュレーション）の状態と出来事を読んで、three.js で 1 コマを描く。
 * 流れ: 世界 → 手もとの武器（深度だけ消して重ねる）→ 光のにじみ（ブルーム）→ 画面効果（ふちの暗さ・被弾の赤・色ずれ）→ 色の変換。
 */
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { bossBeams } from '../sim/ai.ts';
import { ENEMIES, type EnemyKind } from '../sim/defs.ts';
import { buildLevel } from '../sim/level.ts';
import { TAU } from '../sim/math.ts';
import { WEAPONS, type WeaponId } from '../sim/weapons.ts';
import { EYE, SPAWN_TIME, type Enemy, type Ev, type World } from '../sim/world.ts';
import { createArena, type Arena } from './arena.ts';
import { Beams, Debris, Flashes, Particles, Rings, rgbOf } from './fx.ts';
import { ModelLib, animateEnemy, createEnemyView, disposeEnemyView, type EnemyView } from './models.ts';
import { createSky, type Sky } from './sky.ts';
import { glowTexture } from './textures.ts';
import { ViewModel, type ViewModelState } from './viewmodel.ts';

export type Quality = 'low' | 'medium' | 'high' | 'ultra';
export const QUALITY_ORDER: Quality[] = ['low', 'medium', 'high', 'ultra'];
export const QUALITY_NAMES: Record<Quality, string> = { low: '軽い', medium: '標準', high: '高い', ultra: '最高' };

type QualityDef = { pixelRatio: number; shadow: number; bloom: boolean; msaa: number; particles: number; debris: number; sky: number; lights: number; minScale: number };
const QUALITY: Record<Quality, QualityDef> = {
  low: { pixelRatio: 0.75, shadow: 0, bloom: false, msaa: 0, particles: 1200, debris: 80, sky: 0, lights: 2, minScale: 0.6 },
  medium: { pixelRatio: 1, shadow: 1024, bloom: true, msaa: 0, particles: 2400, debris: 160, sky: 1, lights: 3, minScale: 0.6 },
  high: { pixelRatio: 1.5, shadow: 2048, bloom: true, msaa: 4, particles: 4000, debris: 260, sky: 2, lights: 4, minScale: 0.6 },
  ultra: { pixelRatio: 2, shadow: 4096, bloom: true, msaa: 4, particles: 6000, debris: 400, sky: 2, lights: 5, minScale: 0.7 },
};

/** 光のにじみ（ブルーム）の強さ */
const BLOOM = 0.42;

/** のぞきこんだときの倍率 */
export const ZOOM: Record<WeaponId, number> = { rifle: 1.35, scatter: 1.2, launcher: 1.25, rail: 3 };

export type ViewOptions = { quality: Quality; fov: number; reduceFlash: boolean };

export type FrameInput = {
  /** 実時間の経過（秒）と、世界の時間の進み（オーバードライブ中は遅い） */
  dt: number;
  worldDt: number;
  mode: 'attract' | 'play';
  /** 音楽の拍（0〜1）、戦いの激しさ（0〜1）、色の熱さ（0 = 青、1 = 赤） */
  beat: number;
  energy: number;
  hue: number;
  lookX: number;
  lookY: number;
  strafe: number;
};

const FX_SHADER = {
  uniforms: {
    tDiffuse: { value: null as THREE.Texture | null },
    uTime: { value: 0 },
    uDamage: { value: 0 },
    uLow: { value: 0 },
    uOd: { value: 0 },
    uFlash: { value: 0 },
    uShield: { value: 0 },
    uHeal: { value: 0 },
    uDeath: { value: 0 },
    uDash: { value: 0 },
    uZoom: { value: 0 },
  },
  vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse; uniform float uTime; uniform float uDamage; uniform float uLow; uniform float uOd;
    uniform float uFlash; uniform float uShield; uniform float uHeal; uniform float uDeath; uniform float uDash; uniform float uZoom;
    varying vec2 vUv;
    void main(){
      vec2 c = vUv - 0.5;
      float r = length(c);
      // 色ずれ: ふちほど強い。オーバードライブ・被弾・ダッシュで増える
      float ca = (0.0012 + uOd * 0.007 + uDamage * 0.004 + uDash * 0.008) * r * 2.0;
      vec3 col;
      col.r = texture2D(tDiffuse, vUv + c * ca).r;
      col.g = texture2D(tDiffuse, vUv).g;
      col.b = texture2D(tDiffuse, vUv - c * ca).b;
      float luma = dot(col, vec3(0.2126, 0.7152, 0.0722));
      // ふちを暗く（のぞきこむと強まる）
      float vig = smoothstep(0.92 - uZoom * 0.2, 0.28, r);
      col *= mix(0.55 - uZoom * 0.2, 1.0, vig);
      float edge = smoothstep(0.18, 0.72, r);
      // オーバードライブ: 冷たい色に寄せ、ふちに光の筋
      vec3 od = mix(vec3(luma), col, 0.75) * vec3(0.78, 1.02, 1.28);
      float streak = pow(abs(sin(atan(c.y, c.x) * 24.0 + uTime * 3.0)), 12.0) * smoothstep(0.34, 0.8, r);
      col = mix(col, od + vec3(0.1, 0.5, 0.9) * streak * 0.2, uOd);
      // 体力が少ない: 脈打つ赤いふちと、少し色あせた画面
      float pulse = 0.6 + 0.4 * sin(uTime * 5.5);
      col = mix(col, mix(vec3(luma), col, 0.55), uLow * 0.6);
      col += vec3(0.9, 0.03, 0.02) * edge * edge * uLow * pulse * 0.55;
      // 被弾（赤）・シールドで受けた（青）・回復（緑）
      col += vec3(1.0, 0.04, 0.02) * edge * uDamage * 0.9;
      col += vec3(0.1, 0.5, 1.0) * edge * uShield * 0.7;
      col += vec3(0.1, 0.9, 0.35) * edge * edge * uHeal * 0.45;
      // 倒れた: 色を抜いて暗く
      col = mix(col, vec3(luma) * vec3(0.9, 0.5, 0.5) * 0.6, uDeath * 0.85);
      col += vec3(uFlash);
      gl_FragColor = vec4(col, 1.0);
    }`,
};

type Timer = { t: number; fn: () => void };
type ViewRec = { view: EnemyView; stamp: number };

const tmpV = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();
const tmpQ = new THREE.Quaternion();
const tmpS = new THREE.Vector3();
const tmpM = new THREE.Matrix4();
const tmpC = new THREE.Color();
const Z_AXIS = new THREE.Vector3(0, 0, 1);
const ZERO_M = new THREE.Matrix4().makeScale(0, 0, 0);

const noise = (t: number, seed: number) => Math.sin(t * 1.7 + seed) * 0.5 + Math.sin(t * 3.1 + seed * 2.3) * 0.3 + Math.sin(t * 5.3 + seed * 4.1) * 0.2;

export class View {
  readonly renderer: THREE.WebGLRenderer;
  readonly camera: THREE.PerspectiveCamera;
  readonly scene = new THREE.Scene();
  private composer!: EffectComposer;
  private bloom: UnrealBloomPass | null = null;
  private fxPass!: ShaderPass;
  private readonly sky: Sky;
  private readonly arena: Arena;
  private readonly lib = new ModelLib();
  private readonly viewmodel = new ViewModel();
  private readonly enemyGroup = new THREE.Group();
  private readonly views = new Map<number, ViewRec>();
  private stamp = 0;
  private particles!: Particles;
  private beams!: Beams;
  private rings!: Rings;
  private debris!: Debris;
  private flashes!: Flashes;
  private readonly fxGroup = new THREE.Group();
  private readonly partTex = glowTexture(64, 0.2);
  private readonly shots: THREE.InstancedMesh;
  private readonly orbs: THREE.InstancedMesh;
  private readonly timers: Timer[] = [];
  private quality: Quality;
  private q: QualityDef;
  private fov: number;
  private reduceFlash: boolean;
  private width = 1;
  private height = 1;
  private dpr = 1;
  private pixelH = 1;
  private scale = 1;
  /** こま落ちしたときに、解像度を自動で下げるか */
  adaptive = true;
  private time = 0;
  private fpsAvg = 60;
  private slowT = 0;
  private fastT = 0;
  // カメラの揺れ・画面効果
  private trauma = 0;
  private fovKick = 0;
  private landDip = 0;
  private landV = 0;
  private roll = 0;
  private dmg = 0;
  private shield = 0;
  private heal = 0;
  private flash = 0;
  private death = 0;
  private od = 0;
  private dashT = 0;
  private flashAt = -1;
  private attractA = 0;
  private trailAcc = 0;
  private moteAcc = 0;
  private readonly player = new THREE.Vector3();
  private readonly muzzle = new THREE.Vector3();
  private readonly vmState: ViewModelState = { weapon: 'rifle', reload: 0, swap: 0, zoom: 0, speed: 0, onGround: true, vy: 0, lookX: 0, lookY: 0, strafe: 0, overdrive: false, dash: false, ammo: 1, hidden: false };

  constructor(canvas: HTMLCanvasElement, opts: ViewOptions) {
    this.quality = opts.quality;
    this.q = QUALITY[opts.quality];
    this.fov = opts.fov;
    this.reduceFlash = opts.reduceFlash;
    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance', stencil: false, depth: true, alpha: false });
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.05;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;
    this.renderer.info.autoReset = false;
    this.camera = new THREE.PerspectiveCamera(opts.fov, 1, 0.06, 4200);
    this.camera.rotation.order = 'YXZ';
    this.scene.add(this.camera);

    this.sky = createSky(this.renderer, this.q.sky);
    this.scene.add(this.sky.group);
    this.scene.environment = this.sky.environment;
    this.scene.environmentIntensity = 0.9;
    this.viewmodel.setEnvironment(this.sky.environment);
    this.arena = createArena(buildLevel(), this.sky.sunDir, this.renderer.capabilities.getMaxAnisotropy());
    this.scene.add(this.arena.group);
    this.scene.add(this.enemyGroup, this.fxGroup);

    // 弾（敵の光弾・自分のプラズマ）と回復オーブは、まとめて 1 回で描く
    const shotMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    this.shots = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), shotMat, 420);
    this.shots.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.shots.frustumCulled = false;
    this.shots.count = 0;
    this.shots.setColorAt(0, tmpC.setRGB(1, 1, 1));
    const orbMat = new THREE.MeshBasicMaterial({ color: 0xffffff, toneMapped: false });
    this.orbs = new THREE.InstancedMesh(new THREE.OctahedronGeometry(1, 0), orbMat, 64);
    this.orbs.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.orbs.frustumCulled = false;
    this.orbs.count = 0;
    this.orbs.setColorAt(0, tmpC.setRGB(1, 1, 1));
    this.scene.add(this.shots, this.orbs);

    this.buildFx();
    this.buildComposer();
    this.applyQuality();
  }

  private buildFx(): void {
    for (const c of [...this.fxGroup.children]) this.fxGroup.remove(c);
    this.particles?.dispose();
    this.beams?.dispose();
    this.rings?.dispose();
    this.debris?.dispose();
    this.flashes?.dispose();
    this.particles = new Particles(this.q.particles, this.partTex);
    this.beams = new Beams(160, 24);
    this.rings = new Rings(40);
    this.debris = new Debris(this.q.debris);
    this.flashes = new Flashes(this.q.lights, 48);
    this.fxGroup.add(this.particles.points, this.beams.group, this.rings.group, this.debris.mesh, this.flashes.group);
  }

  private buildComposer(): void {
    this.composer?.dispose();
    const size = this.renderer.getDrawingBufferSize(new THREE.Vector2());
    const hdr = this.renderer.extensions.has('EXT_color_buffer_float') || this.renderer.extensions.has('EXT_color_buffer_half_float');
    const target = new THREE.WebGLRenderTarget(Math.max(1, size.x), Math.max(1, size.y), { type: hdr ? THREE.HalfFloatType : THREE.UnsignedByteType, samples: this.q.msaa, depthBuffer: true });
    this.composer = new EffectComposer(this.renderer, target);
    this.composer.addPass(new RenderPass(this.scene, this.camera));
    const weaponPass = new RenderPass(this.viewmodel.scene, this.viewmodel.camera);
    weaponPass.clear = false;
    weaponPass.clearDepth = true;
    this.composer.addPass(weaponPass);
    this.bloom = null;
    if (this.q.bloom) {
      this.bloom = new UnrealBloomPass(new THREE.Vector2(size.x, size.y), BLOOM, 0.5, 1.0);
      this.composer.addPass(this.bloom);
    }
    this.fxPass = new ShaderPass(FX_SHADER);
    this.composer.addPass(this.fxPass);
    this.composer.addPass(new OutputPass());
  }

  private applyQuality(): void {
    this.arena.setShadows(this.q.shadow > 0, this.q.shadow || 1024);
    this.applySize();
  }

  private applySize(): void {
    // 描画の解像度（ピクセル）。表示の大きさは CSS が決める
    const pr = Math.min(this.dpr, this.q.pixelRatio) * this.scale;
    const pw = Math.max(2, Math.round(this.width * pr));
    const ph = Math.max(2, Math.round(this.height * pr));
    this.pixelH = ph;
    this.renderer.setPixelRatio(1);
    this.renderer.setSize(pw, ph, false);
    this.composer.setPixelRatio(1);
    this.composer.setSize(pw, ph);
    this.camera.aspect = this.width / this.height;
    this.camera.updateProjectionMatrix();
    this.viewmodel.setAspect(this.width / this.height);
  }

  resize(width: number, height: number, dpr: number): void {
    const w = Math.max(1, Math.floor(width));
    const h = Math.max(1, Math.floor(height));
    if (w === this.width && h === this.height && dpr === this.dpr) return;
    this.width = w;
    this.height = h;
    this.dpr = dpr;
    this.applySize();
  }

  setQuality(q: Quality): void {
    if (q === this.quality) return;
    const prev = this.q;
    this.quality = q;
    this.q = QUALITY[q];
    this.scale = 1;
    if (prev.particles !== this.q.particles || prev.debris !== this.q.debris || prev.lights !== this.q.lights) this.buildFx();
    this.buildComposer();
    this.applyQuality();
  }

  setFov(fov: number): void {
    this.fov = fov;
  }

  /** 縦長の画面では横の視野が狭くなりすぎるので、そのぶん縦の視野を広げる */
  private verticalFov(): number {
    const aspect = this.width / this.height;
    if (aspect >= 1.3) return this.fov;
    const half = Math.tan(THREE.MathUtils.degToRad(this.fov) / 2) * 1.3;
    return Math.min(104, THREE.MathUtils.radToDeg(2 * Math.atan(half / aspect)));
  }

  setReduceFlash(on: boolean): void {
    this.reduceFlash = on;
  }

  get info(): { fps: number; scale: number; calls: number; triangles: number; quality: Quality } {
    return { fps: this.fpsAvg, scale: this.scale, calls: this.renderer.info.render.calls, triangles: this.renderer.info.render.triangles, quality: this.quality };
  }

  /** 画面の中央で、視線の角度 1 ラジアンが何ピクセル（CSS）にあたるか */
  get pixelsPerRadian(): number {
    return this.height / 2 / Math.tan(THREE.MathUtils.degToRad(this.camera.fov) / 2);
  }

  /** 新しい戦いを始める前に、前の戦いの表示を片づける */
  reset(): void {
    for (const rec of this.views.values()) {
      this.enemyGroup.remove(rec.view.root);
      disposeEnemyView(rec.view);
    }
    this.views.clear();
    this.timers.length = 0;
    this.trauma = this.dmg = this.shield = this.heal = this.flash = this.death = this.od = this.dashT = 0;
    this.landDip = this.landV = this.fovKick = 0;
  }

  /** 世界の座標を画面の座標（CSS ピクセル）へ。画面の外・後ろなら false */
  project(x: number, y: number, z: number, out: { x: number; y: number }): boolean {
    tmpV.set(x, y, z).project(this.camera);
    if (tmpV.z < -1 || tmpV.z > 1 || Math.abs(tmpV.x) > 1.05 || Math.abs(tmpV.y) > 1.05) return false;
    out.x = (tmpV.x * 0.5 + 0.5) * this.width;
    out.y = (0.5 - tmpV.y * 0.5) * this.height;
    return true;
  }

  /**
   * 画面全体を白く光らせる。短い間に何度も光らないよう、間隔をあける
   * （1 秒に 3 回を超える点滅を作らないため）。
   */
  private screenFlash(amount: number, reduced: number): void {
    if (this.time - this.flashAt < 0.4) return;
    this.flashAt = this.time;
    this.flash = Math.max(this.flash, this.reduceFlash ? reduced : amount);
  }

  private shake(amount: number): void {
    this.trauma = Math.min(1, this.trauma + amount * (this.reduceFlash ? 0.35 : 1));
  }

  private shakeAt(x: number, y: number, z: number, power: number, range: number): void {
    const d = Math.hypot(x - this.player.x, y - this.player.y, z - this.player.z);
    if (d < range) this.shake(power * (1 - d / range));
  }

  private after(t: number, fn: () => void): void {
    this.timers.push({ t, fn });
  }

  // ------------------------------------------------------------------ 出来事 → 演出
  handle(ev: Ev, world: World): void {
    const P = this.particles;
    switch (ev.t) {
      case 'fire': {
        this.viewmodel.fire(ev.weapon, !this.reduceFlash);
        const c = WEAPONS[ev.weapon].color;
        this.flashes.light(this.muzzle.x, this.muzzle.y, this.muzzle.z, c, ev.weapon === 'rifle' ? 22 : 60, 0.07, 16);
        this.shake(ev.weapon === 'rifle' ? 0.035 : ev.weapon === 'scatter' ? 0.2 : ev.weapon === 'launcher' ? 0.16 : 0.32);
        if (ev.weapon === 'rail') this.fovKick += 5;
        if (ev.weapon === 'scatter') this.fovKick += 2;
        break;
      }
      case 'tracer': {
        const [r, g, b] = rgbOf(WEAPONS[ev.weapon].color, 2.6);
        const m = this.muzzle;
        if (ev.weapon === 'rail') {
          this.beams.add(m.x, m.y, m.z, ev.x, ev.y, ev.z, 0.5, 0.45, r, g * 0.6, b * 0.6);
          this.beams.add(m.x, m.y, m.z, ev.x, ev.y, ev.z, 0.14, 0.6, 3, 3, 3);
          // 光線のまわりに、らせんの粒
          tmpV.set(ev.x - m.x, ev.y - m.y, ev.z - m.z);
          const len = tmpV.length();
          tmpV.divideScalar(len || 1);
          tmpV2.set(0, 1, 0).cross(tmpV).normalize();
          const up = new THREE.Vector3().crossVectors(tmpV, tmpV2);
          const n = Math.min(90, Math.floor(len * 1.6));
          for (let i = 0; i < n; i++) {
            const t = (i / n) * len;
            const a = t * 2.4;
            const ox = (tmpV2.x * Math.cos(a) + up.x * Math.sin(a)) * 0.22;
            const oy = (tmpV2.y * Math.cos(a) + up.y * Math.sin(a)) * 0.22;
            const oz = (tmpV2.z * Math.cos(a) + up.z * Math.sin(a)) * 0.22;
            P.spawn(m.x + tmpV.x * t + ox, m.y + tmpV.y * t + oy, m.z + tmpV.z * t + oz, ox * 3, oy * 3, oz * 3, 0.5 + Math.random() * 0.4, 0.09, r, g * 0.5, b * 0.7, 1.5);
          }
        } else {
          const w = ev.weapon === 'rifle' ? 0.07 : 0.045;
          this.beams.add(m.x, m.y, m.z, ev.x, ev.y, ev.z, w, ev.weapon === 'rifle' ? 0.075 : 0.11, r, g, b);
        }
        if (ev.wall) {
          P.burst(ev.x, ev.y, ev.z, ev.weapon === 'rail' ? 26 : ev.weapon === 'rifle' ? 5 : 3, ev.weapon === 'rail' ? 9 : 5, 0.35, 0.07, r, g, b, 2.5, 1.2);
          this.flashes.glow(ev.x, ev.y, ev.z, ev.weapon === 'rail' ? 2.2 : 0.55, 0.12, r * 0.5, g * 0.5, b * 0.5);
        }
        break;
      }
      case 'hit': {
        const e = findEnemy(world, ev.id);
        const col = e ? e.def.color : 0xffffff;
        const [r, g, b] = rgbOf(col, 2.2);
        if (ev.crit) {
          P.burst(ev.x, ev.y, ev.z, 12, 8, 0.4, 0.09, 3, 2.6, 1.2, 2.5, 0.8);
          this.flashes.glow(ev.x, ev.y, ev.z, 1.5, 0.14, 2.6, 2.2, 1.0, true);
        } else {
          P.burst(ev.x, ev.y, ev.z, 5, 5, 0.3, 0.07, r, g, b, 2.5, 0.8);
          this.flashes.glow(ev.x, ev.y, ev.z, 0.6, 0.09, r * 0.6, g * 0.6, b * 0.6);
        }
        break;
      }
      case 'arc': {
        // ぎざぎざの電撃
        let ax = ev.x0;
        let ay = ev.y0;
        let az = ev.z0;
        const seg = 5;
        for (let i = 1; i <= seg; i++) {
          const k = i / seg;
          const j = i === seg ? 0 : 0.55;
          const bx = ev.x0 + (ev.x1 - ev.x0) * k + (Math.random() - 0.5) * j;
          const by = ev.y0 + (ev.y1 - ev.y0) * k + (Math.random() - 0.5) * j;
          const bz = ev.z0 + (ev.z1 - ev.z0) * k + (Math.random() - 0.5) * j;
          this.beams.add(ax, ay, az, bx, by, bz, 0.09, 0.22, 1.2, 2.4, 3);
          ax = bx;
          ay = by;
          az = bz;
        }
        P.burst(ev.x1, ev.y1, ev.z1, 8, 6, 0.3, 0.07, 1.2, 2.4, 3, 3);
        break;
      }
      case 'die':
        this.dieFx(ev.kind, ev.x, ev.y, ev.z, ev.dx, ev.dz);
        break;
      case 'spawn': {
        const def = ENEMIES[ev.kind];
        const [r, g, b] = rgbOf(def.color, 2.2);
        const big = ev.kind === 'boss';
        const gy = def.flying ? ev.y : ev.y - def.bodyY + 0.06;
        const R = big ? 9 : def.radius * 2.4;
        this.rings.add(ev.x, gy, ev.z, 0.3, R, big ? 2.6 : 0.9, r, g, b, !def.flying || big);
        this.rings.add(ev.x, gy, ev.z, R, 0.2, big ? 3 : 0.9, r * 0.5, g * 0.5, b * 0.5, !def.flying || big);
        this.beams.add(ev.x, gy, ev.z, ev.x, gy + (big ? 60 : 9), ev.z, big ? 3.5 : def.radius * 1.4, big ? 2.8 : 0.85, r * 0.7, g * 0.7, b * 0.7);
        for (let i = 0; i < (big ? 90 : 16); i++) {
          const a = Math.random() * TAU;
          const rr = Math.random() * R * 0.6;
          P.spawn(ev.x + Math.cos(a) * rr, gy + Math.random() * 0.5, ev.z + Math.sin(a) * rr, 0, 2 + Math.random() * (big ? 14 : 5), 0, 0.6 + Math.random() * 0.6, big ? 0.22 : 0.1, r, g, b, 0.6);
        }
        this.flashes.glow(ev.x, ev.y, ev.z, big ? 16 : def.radius * 4, big ? 1.2 : 0.5, r * 0.5, g * 0.5, b * 0.5);
        if (big) this.shake(0.5);
        break;
      }
      case 'eshot': {
        const [r, g, b] = rgbOf(ENEMIES[ev.kind].color, 2.4);
        this.flashes.glow(ev.x, ev.y, ev.z, ev.kind === 'tank' || ev.kind === 'boss' ? 2.2 : 1.1, 0.1, r, g, b, true);
        break;
      }
      case 'explosion': {
        const k = ev.r / 5;
        P.burst(ev.x, ev.y, ev.z, Math.floor(46 * k), 15 * k, 0.75, 0.34 * k, 3, 1.5, 0.45, 2.6, 0.1);
        P.burst(ev.x, ev.y, ev.z, Math.floor(30 * k), 22 * k, 0.5, 0.12, 3, 2.6, 1.6, 2.2, 0.9);
        P.burst(ev.x, ev.y, ev.z, Math.floor(14 * k), 5 * k, 1.3, 0.5 * k, 0.9, 0.3, 0.12, 1.5, -0.12);
        this.flashes.glow(ev.x, ev.y, ev.z, ev.r * 2.3, 0.34, 3, 1.9, 0.9, false, 0.9);
        this.flashes.glow(ev.x, ev.y, ev.z, ev.r * 1.1, 0.2, 3, 3, 2.6, true);
        this.rings.add(ev.x, Math.max(0.06, ev.y - 0.4), ev.z, 0.4, ev.r * 1.15, 0.42, 2.6, 1.5, 0.6);
        this.rings.add(ev.x, ev.y, ev.z, 0.3, ev.r * 0.9, 0.3, 2.6, 2, 1.4, false);
        this.flashes.light(ev.x, ev.y + 0.5, ev.z, 0xffa050, 520 * k, 0.45, 12 + ev.r * 4);
        this.debris.burst(ev.x, ev.y, ev.z, Math.floor(6 * k), 9, 0.3, 0xff8040);
        this.shakeAt(ev.x, ev.y, ev.z, ev.big ? 0.85 : 0.6, 14 + ev.r * 3.5);
        break;
      }
      case 'impact': {
        if (ev.owner === 1) P.burst(ev.x, ev.y, ev.z, 7, 5, 0.32, 0.09, 2.6, 0.9, 0.5, 2.5, 0.6);
        else P.burst(ev.x, ev.y, ev.z, 8, 6, 0.32, 0.09, 1.8, 1.0, 2.6, 2.5, 0.6);
        this.flashes.glow(ev.x, ev.y, ev.z, 0.9, 0.12, 1.6, 0.8, 0.6);
        break;
      }
      case 'hurt': {
        const k = Math.min(1, 0.3 + ev.dmg / 34);
        if (ev.shield) this.shield = Math.max(this.shield, k);
        else this.dmg = Math.max(this.dmg, k);
        this.shake(0.2 + ev.dmg / 55);
        break;
      }
      case 'laststand':
        this.screenFlash(0.5, 0.12);
        this.shake(0.5);
        break;
      case 'death':
        this.shake(1);
        break;
      case 'pickup':
        this.heal = 1;
        break;
      case 'jump':
        if (ev.air) {
          this.rings.add(this.player.x, this.player.y + 0.05, this.player.z, 0.2, 1.5, 0.3, 0.5, 1.7, 2.6);
          P.burst(this.player.x, this.player.y, this.player.z, 10, 4, 0.3, 0.08, 0.5, 1.7, 2.6, 3, 0.5);
        }
        break;
      case 'land':
        this.landV -= Math.min(3.2, ev.v * 0.22);
        this.viewmodel.bump(ev.v);
        if (ev.v > 10) {
          this.rings.add(this.player.x, this.player.y + 0.05, this.player.z, 0.3, 2.2, 0.35, 0.8, 0.9, 1.1);
          this.shake(Math.min(0.3, ev.v * 0.014));
        }
        break;
      case 'dash':
        this.dashT = 0.3;
        this.fovKick += 9;
        for (let i = 0; i < 18; i++) {
          const a = Math.random() * TAU;
          P.spawn(this.player.x + Math.cos(a) * 0.5, this.player.y + 0.3 + Math.random() * 1.3, this.player.z + Math.sin(a) * 0.5, 0, 0, 0, 0.3 + Math.random() * 0.2, 0.1, 0.4, 1.5, 2.6, 0);
        }
        break;
      case 'pad':
        this.rings.add(this.player.x, 0.06, this.player.z, 0.4, 3, 0.45, 2.6, 1.7, 0.4);
        P.burst(this.player.x, 0.2, this.player.z, 24, 7, 0.5, 0.1, 2.6, 1.7, 0.4, 2, 0.3, 5);
        this.fovKick += 6;
        break;
      case 'slam': {
        this.rings.add(ev.x, ev.y + 0.06, ev.z, 0.5, ev.r, 0.45, 0.6, 1.9, 2.8);
        this.rings.add(ev.x, ev.y + 0.06, ev.z, 0.2, ev.r * 0.7, 0.6, 2.6, 2.6, 2.6);
        for (let i = 0; i < 46; i++) {
          const a = Math.random() * TAU;
          P.spawn(ev.x + Math.cos(a) * 0.6, ev.y + 0.15, ev.z + Math.sin(a) * 0.6, Math.cos(a) * 15, 1 + Math.random() * 3, Math.sin(a) * 15, 0.5, 0.16, 0.6, 1.9, 2.8, 2.5);
        }
        this.flashes.light(ev.x, ev.y + 1, ev.z, 0x66ccff, 300, 0.3, 20);
        this.shake(0.6);
        break;
      }
      case 'od':
        if (ev.on) {
          this.screenFlash(0.3, 0.08);
          this.rings.add(this.player.x, this.player.y + 0.06, this.player.z, 0.5, 12, 0.7, 0.4, 1.9, 2.8);
          this.fovKick += 8;
        }
        break;
      case 'tell': {
        const [r, g, b] = rgbOf(ENEMIES[ev.kind].color, 2.6);
        if (ev.what === 'stomp') {
          // 衝撃波が届く範囲を、床に前もって示す
          this.rings.add(ev.x, ev.y + 0.07, ev.z, 7.5, 7.5, 0.8, 2.8, 0.5, 0.15, true, true);
          this.rings.add(ev.x, ev.y + 0.07, ev.z, 0.6, 7.5, 0.8, 2.8, 1.2, 0.2, true, true);
        } else if (ev.what === 'lock') {
          this.flashes.glow(ev.x, ev.y, ev.z, 2.6, 0.4, 3, 3, 3, true);
        } else if (ev.what === 'beep') {
          this.flashes.glow(ev.x, ev.y, ev.z, 3.2, 0.55, 3, 0.4, 0.3);
        } else if (ev.what === 'leap') {
          P.burst(ev.x, ev.y + 0.2, ev.z, 10, 4, 0.35, 0.1, r, g, b, 2.5, 0.4);
        } else {
          this.flashes.glow(ev.x, ev.y, ev.z, 1.4, 0.4, r * 0.7, g * 0.7, b * 0.7, true);
        }
        break;
      }
      case 'sniper': {
        this.beams.add(ev.x0, ev.y0, ev.z0, ev.x1, ev.y1, ev.z1, 0.42, 0.4, 3, 0.9, 2.2);
        this.beams.add(ev.x0, ev.y0, ev.z0, ev.x1, ev.y1, ev.z1, 0.12, 0.5, 3, 3, 3);
        this.flashes.glow(ev.x0, ev.y0, ev.z0, 3, 0.2, 3, 1.4, 2.4, true);
        if (!ev.hit) {
          P.burst(ev.x1, ev.y1, ev.z1, 22, 9, 0.45, 0.1, 3, 1.2, 2.4, 2.5, 1);
          this.flashes.glow(ev.x1, ev.y1, ev.z1, 2.4, 0.2, 3, 1.2, 2.4);
        }
        break;
      }
      case 'stomp': {
        this.rings.add(ev.x, ev.y + 0.08, ev.z, 0.6, ev.r, 0.5, 3, 1.5, 0.3);
        this.rings.add(ev.x, ev.y + 0.08, ev.z, 0.3, ev.r * 0.75, 0.65, 3, 2.4, 1.2);
        for (let i = 0; i < 50; i++) {
          const a = Math.random() * TAU;
          P.spawn(ev.x + Math.cos(a) * 1.4, ev.y + 0.15, ev.z + Math.sin(a) * 1.4, Math.cos(a) * ev.r * 2.2, 0.6 + Math.random() * 2.5, Math.sin(a) * ev.r * 2.2, 0.5, 0.2, 3, 1.5, 0.3, 2.4);
        }
        this.flashes.light(ev.x, ev.y + 1, ev.z, 0xff8030, 380, 0.3, 22);
        this.shakeAt(ev.x, ev.y, ev.z, 0.7, 30);
        break;
      }
      case 'boss': {
        const boss = world.boss;
        if (ev.what === 'phase2' && boss) {
          this.screenFlash(0.4, 0.1);
          this.rings.add(boss.pos.x, boss.pos.y, boss.pos.z, 1, 26, 0.9, 3, 0.5, 0.4, false);
          P.burst(boss.pos.x, boss.pos.y, boss.pos.z, 120, 26, 1.1, 0.3, 3, 0.6, 0.4, 1.6);
          this.shake(0.8);
        } else if (ev.what === 'laser' && boss) {
          this.flashes.glow(boss.pos.x, boss.pos.y - 3, boss.pos.z, 9, 1.2, 3, 0.5, 0.3, true);
        }
        break;
      }
      case 'melee': {
        const e = findEnemy(world, ev.id);
        if (e) {
          const fx = e.pos.x - Math.sin(e.yaw) * 0.9;
          const fz = e.pos.z - Math.cos(e.yaw) * 0.9;
          P.burst(fx, e.pos.y + 0.8, fz, 12, 6, 0.3, 0.1, 3, 1.2, 0.4, 2.5, 0.5);
          this.flashes.glow(fx, e.pos.y + 0.8, fz, 1.6, 0.14, 3, 1.4, 0.5, true);
        }
        break;
      }
      case 'blink': {
        this.beams.add(ev.x0, ev.y0, ev.z0, ev.x1, ev.y1, ev.z1, 0.3, 0.5, 2.6, 0.8, 2.2);
        this.rings.add(ev.x0, 0.07, ev.z0, 1.6, 0.1, 0.4, 2.6, 0.8, 2.2);
        this.rings.add(ev.x1, 0.07, ev.z1, 0.1, 1.8, 0.5, 2.6, 0.8, 2.2);
        P.burst(ev.x0, ev.y0, ev.z0, 22, 5, 0.5, 0.11, 2.6, 0.8, 2.2, 2);
        P.burst(ev.x1, ev.y1, ev.z1, 22, 5, 0.5, 0.11, 2.6, 0.8, 2.2, 2);
        break;
      }
      case 'clear':
        this.rings.add(0, 0.08, 0, 2, 46, 1.6, 0.5, 2, 2.8);
        break;
      case 'wave':
        if (ev.boss) this.shake(0.3);
        break;
      default:
        break;
    }
  }

  private dieFx(kind: EnemyKind, x: number, y: number, z: number, dx: number, dz: number): void {
    const def = ENEMIES[kind];
    const [r, g, b] = rgbOf(def.color, 2.6);
    const P = this.particles;
    if (kind === 'boss') {
      // 連鎖する爆発のあと、大爆発
      for (let i = 0; i < 12; i++) {
        this.after(i * 0.18, () => {
          const ox = (Math.random() - 0.5) * 6;
          const oy = (Math.random() - 0.5) * 6;
          const oz = (Math.random() - 0.5) * 6;
          P.burst(x + ox, y + oy, z + oz, 40, 16, 0.7, 0.3, 3, 1.5, 0.5, 2.4);
          this.flashes.glow(x + ox, y + oy, z + oz, 7, 0.35, 3, 1.9, 0.9, true);
          this.flashes.light(x + ox, y + oy, z + oz, 0xffa050, 600, 0.3, 40);
          this.debris.burst(x + ox, y + oy, z + oz, 10, 14, 0.7, def.color);
          this.shake(0.4);
        });
      }
      this.after(2.3, () => {
        P.burst(x, y, z, 260, 44, 1.6, 0.5, 3, 1.6, 0.6, 1.6);
        P.burst(x, y, z, 160, 60, 1.1, 0.2, 3, 3, 2.4, 1.4, 0.5);
        this.flashes.glow(x, y, z, 46, 1.1, 3, 2.2, 1.2, false, 1);
        this.flashes.glow(x, y, z, 26, 0.7, 3, 3, 3, true);
        this.rings.add(x, y, z, 1, 60, 1.3, 3, 2.2, 1.2, false);
        this.rings.add(x, 0.1, z, 1, 50, 1.5, 3, 1.4, 0.5);
        this.flashes.light(x, y, z, 0xffd0a0, 3000, 0.9, 90);
        this.debris.burst(x, y, z, 80, 24, 1.1, def.color);
        this.screenFlash(0.7, 0.15);
        this.shake(1);
      });
      return;
    }
    const s = def.bodyR;
    const big = kind === 'tank';
    P.burst(x, y, z, big ? 90 : 26, big ? 20 : 11, 0.7, big ? 0.34 : 0.2, 3, 1.6, 0.5, 2.6, 0.1);
    P.burst(x, y, z, big ? 60 : 18, big ? 26 : 15, 0.55, 0.1, r, g, b, 2.2, 0.9);
    this.flashes.glow(x, y, z, s * (big ? 7 : 5), 0.3, 3, 2, 1, false, 0.8);
    this.flashes.glow(x, y, z, s * 3, 0.18, r, g, b, true);
    this.rings.add(x, y, z, 0.2, s * (big ? 6 : 3.6), 0.4, r, g, b, false);
    this.flashes.light(x, y, z, def.color, big ? 500 : 140, 0.35, big ? 34 : 18);
    this.debris.burst(x, y, z, big ? 34 : 9, big ? 13 : 9, s * 0.42, def.color, dx, dz);
    this.shakeAt(x, y, z, big ? 0.6 : 0.2, big ? 40 : 18);
  }

  // ------------------------------------------------------------------ 1 コマ
  frame(world: World | null, f: FrameInput, events: readonly Ev[] | null = null): void {
    const dt = f.dt;
    const wdt = f.worldDt;
    this.time += dt;
    const time = this.time;
    this.renderer.info.reset();

    // 画面効果の減衰
    this.trauma = Math.max(0, this.trauma - dt * 1.7);
    this.dmg = Math.max(0, this.dmg - dt * 1.9);
    this.shield = Math.max(0, this.shield - dt * 2.6);
    this.heal = Math.max(0, this.heal - dt * 2.4);
    this.flash = Math.max(0, this.flash - dt * 2.8);
    this.dashT = Math.max(0, this.dashT - dt);
    this.fovKick += (0 - this.fovKick) * Math.min(1, dt * 7);
    // ばねは、コマ落ちしても暴れないように細かく刻んで進める
    const springSteps = Math.max(1, Math.ceil(dt / 0.008));
    for (let i = 0; i < springSteps; i++) {
      const h = dt / springSteps;
      this.landV += (-this.landDip * 150 - this.landV * 16) * h;
      this.landDip += this.landV * h;
    }

    for (let i = this.timers.length - 1; i >= 0; i--) {
      const tm = this.timers[i];
      tm.t -= wdt;
      if (tm.t <= 0) {
        this.timers.splice(i, 1);
        tm.fn();
      }
    }

    const cam = this.camera;
    const vm = this.vmState;
    let zoom = 0;
    let low = 0;
    if (world && f.mode === 'play') {
      const p = world.player;
      this.player.set(p.pos.x, p.pos.y, p.pos.z);
      p.stepOffset *= Math.exp(-14 * dt);
      const dead = !p.alive;
      this.death += ((dead ? 1 : 0) - this.death) * Math.min(1, dt * (dead ? 1.6 : 6));
      this.od += ((p.odT > 0 ? 1 : 0) - this.od) * Math.min(1, dt * 6);
      low = dead ? 0 : Math.max(0, 1 - p.hp / (world.mods.maxHp * 0.35));
      zoom = p.zoom;
      const t2 = this.trauma * this.trauma;
      const strafe = f.strafe;
      this.roll += (-strafe * 0.014 - this.roll) * Math.min(1, dt * 8);
      const eye = EYE - this.death * 1.1;
      cam.position.set(p.pos.x, p.pos.y + eye + p.stepOffset + this.landDip * 0.07, p.pos.z);
      cam.rotation.set(
        p.pitch + p.kickPitch + t2 * 0.045 * noise(time * 22, 1) - this.death * 0.25,
        p.yaw + p.kickYaw + t2 * 0.045 * noise(time * 22, 7),
        this.roll + t2 * 0.05 * noise(time * 22, 13) + this.death * 0.5,
      );
      const base = THREE.MathUtils.degToRad(this.verticalFov());
      const zm = 1 + (ZOOM[p.weapon] - 1) * p.zoom;
      const fov = THREE.MathUtils.radToDeg(2 * Math.atan(Math.tan(base / 2) / zm)) + this.fovKick * (1 - 0.7 * p.zoom) * (this.reduceFlash ? 0.4 : 1) + this.od * 4;
      if (Math.abs(fov - cam.fov) > 0.01) {
        cam.fov = fov;
        cam.updateProjectionMatrix();
      }
      const ws = p.weapons[p.weapon];
      vm.weapon = p.weapon;
      vm.reload = ws.reloadT > 0 ? 1 - ws.reloadT / ws.reloadDur : 0;
      vm.swap = Math.max(0, p.switchT / 0.28);
      vm.zoom = p.zoom;
      vm.speed = Math.hypot(p.vel.x, p.vel.z);
      vm.onGround = p.onGround;
      vm.vy = p.vel.y;
      vm.lookX = f.lookX;
      vm.lookY = f.lookY;
      vm.strafe = strafe;
      vm.overdrive = p.odT > 0;
      vm.dash = p.dashT > 0;
      vm.ammo = ws.ammo / world.magOf(p.weapon);
      vm.hidden = dead;
    } else {
      // タイトル画面: アリーナのまわりをゆっくり回る
      this.attractA += dt * 0.07;
      const a = this.attractA;
      const R = 27 + Math.sin(a * 0.7) * 5;
      cam.position.set(Math.cos(a) * R, 7.5 + Math.sin(a * 1.3) * 2.5, Math.sin(a) * R);
      cam.rotation.set(0, 0, 0);
      cam.lookAt(0, 5.5, 0);
      this.player.set(0, -100, 0);
      if (Math.abs(cam.fov - 62) > 0.01) {
        cam.fov = 62;
        cam.updateProjectionMatrix();
      }
      this.death += (0 - this.death) * Math.min(1, dt * 6);
      this.od += (0 - this.od) * Math.min(1, dt * 6);
      vm.hidden = true;
    }
    cam.updateMatrixWorld();
    this.viewmodel.update(dt, vm);
    if (!vm.hidden) this.viewmodel.muzzleWorld(cam, this.muzzle);
    if (world && events) for (let i = 0; i < events.length; i++) this.handle(events[i], world);

    if (world) {
      this.syncEnemies(world, wdt);
      this.syncShots(world, wdt);
      this.syncOrbs(world);
    } else {
      this.shots.count = 0;
      this.orbs.count = 0;
    }

    // 空気中のちり（奥行きが感じられる）
    this.moteAcc += dt * 26;
    while (this.moteAcc >= 1) {
      this.moteAcc -= 1;
      const a = Math.random() * TAU;
      const d = 3 + Math.random() * 26;
      this.particles.spawn(cam.position.x + Math.cos(a) * d, 0.3 + Math.random() * 9, cam.position.z + Math.sin(a) * d, (Math.random() - 0.5) * 0.5, 0.15 + Math.random() * 0.4, (Math.random() - 0.5) * 0.5, 3 + Math.random() * 3, 0.035, 0.25 + f.hue * 0.5, 0.5, 0.75 - f.hue * 0.5, 0);
    }

    this.particles.update(wdt, this.pixelH, THREE.MathUtils.degToRad(cam.fov));
    this.beams.update(wdt, cam.position);
    this.rings.update(wdt, cam.quaternion);
    this.debris.update(wdt);
    this.flashes.update(wdt);
    this.sky.update(time, cam);
    this.arena.update(time, f.beat, f.energy, this.player, f.hue);

    const u = this.fxPass.uniforms;
    u.uTime.value = time;
    u.uDamage.value = this.dmg;
    u.uShield.value = this.shield;
    u.uHeal.value = this.heal;
    u.uFlash.value = this.flash;
    u.uLow.value = low;
    u.uOd.value = this.od * (this.reduceFlash ? 0.5 : 1);
    u.uDeath.value = this.death;
    u.uDash.value = this.dashT / 0.3;
    u.uZoom.value = zoom;
    if (this.bloom) this.bloom.strength = BLOOM + f.beat * 0.06 + this.od * 0.2;

    this.composer.render(dt);
    this.adapt(dt);
  }

  /** こま落ちが続いたら解像度を下げ、余裕があれば戻す */
  private adapt(dt: number): void {
    if (dt <= 0 || dt > 0.5) return;
    this.fpsAvg += (1 / dt - this.fpsAvg) * 0.05;
    if (!this.adaptive) return;
    if (this.fpsAvg < 44) {
      this.slowT += dt;
      this.fastT = 0;
    } else if (this.fpsAvg > 57) {
      this.fastT += dt;
      this.slowT = 0;
    } else {
      this.slowT = 0;
      this.fastT = 0;
    }
    if (this.slowT > 1.5 && this.scale > this.q.minScale) {
      this.scale = Math.max(this.q.minScale, this.scale - 0.1);
      this.slowT = 0;
      this.applySize();
    } else if (this.fastT > 6 && this.scale < 1) {
      this.scale = Math.min(1, this.scale + 0.1);
      this.fastT = 0;
      this.applySize();
    }
  }

  private syncEnemies(world: World, dt: number): void {
    this.stamp++;
    const time = world.time;
    for (const e of world.enemies) {
      let rec = this.views.get(e.id);
      if (!rec) {
        rec = { view: createEnemyView(e.kind, this.lib), stamp: 0 };
        this.views.set(e.id, rec);
        this.enemyGroup.add(rec.view.root);
      }
      rec.stamp = this.stamp;
      animateEnemy(rec.view, e, time, dt, e.kind === 'boss' ? 3.2 : SPAWN_TIME);
      if (e.kind === 'sniper' && e.state === 1 && e.aimLen > 0) this.sniperSight(e);
      else if (e.kind === 'boss' && e.laserOn > 0) this.bossLaser(e, world, dt);
    }
    for (const [id, rec] of this.views) {
      if (rec.stamp === this.stamp) continue;
      this.enemyGroup.remove(rec.view.root);
      disposeEnemyView(rec.view);
      this.views.delete(id);
    }
  }

  /** スナイパーの照準線。狙いが定まると白く太くなる */
  private sniperSight(e: Enemy): void {
    const mx = e.pos.x - Math.sin(e.yaw) * 0.9;
    const my = e.pos.y + 2.15;
    const mz = e.pos.z - Math.cos(e.yaw) * 0.9;
    const locked = e.tell >= 1;
    const fl = locked ? 0.7 + 0.3 * Math.sin(this.time * 60) : 1;
    const ex = mx + e.aim.x * e.aimLen;
    const ey = my + e.aim.y * e.aimLen;
    const ez = mz + e.aim.z * e.aimLen;
    if (locked) this.beams.line(mx, my, mz, ex, ey, ez, 0.16, 3 * fl, 2.4 * fl, 2.6 * fl);
    else this.beams.line(mx, my, mz, ex, ey, ez, 0.05, 2.4 * (0.4 + e.tell * 1.2), 0.15, 0.3);
  }

  /** ボスの回転レーザー（床をはう）。予告のあいだは細い線 */
  private bossLaser(e: Enemy, world: World, dt: number): void {
    const n = bossBeams(e);
    const H = world.level.half;
    const on = e.laserOn >= 1;
    const y = 0.6;
    // 本体から床へ降りる光
    this.beams.line(e.pos.x, e.pos.y - 2.6, e.pos.z, e.pos.x, y, e.pos.z, on ? 1.4 : 0.3, 3, 0.5, 0.3);
    for (let k = 0; k < n; k++) {
      const a = e.laser + (k * TAU) / n;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      // アリーナの壁までの長さ
      const tx = ca > 0 ? (H - e.pos.x) / ca : ca < 0 ? (-H - e.pos.x) / ca : Infinity;
      const tz = sa > 0 ? (H - e.pos.z) / sa : sa < 0 ? (-H - e.pos.z) / sa : Infinity;
      const len = Math.min(tx, tz, 110);
      const ex = e.pos.x + ca * len;
      const ez = e.pos.z + sa * len;
      if (on) {
        const fl = 0.85 + 0.15 * Math.sin(this.time * 70 + k);
        this.beams.line(e.pos.x, y, e.pos.z, ex, y, ez, 1.5, 3 * fl, 0.45 * fl, 0.25 * fl);
        this.beams.line(e.pos.x, y, e.pos.z, ex, y, ez, 0.4, 3, 2.6, 2.2);
        this.trailAcc += dt * 40;
        while (this.trailAcc >= 1) {
          this.trailAcc -= 1;
          const t = 1.5 + Math.random() * (len - 1.5);
          this.particles.spawn(e.pos.x + ca * t, 0.15, e.pos.z + sa * t, (Math.random() - 0.5) * 3, 2 + Math.random() * 5, (Math.random() - 0.5) * 3, 0.5, 0.12, 3, 0.9, 0.3, 1.5, 0.6);
        }
        this.particles.burst(ex, y, ez, 2, 6, 0.4, 0.12, 3, 1.2, 0.4, 2, 0.6);
      } else {
        this.beams.line(e.pos.x, y, e.pos.z, ex, y, ez, 0.1 + e.tell * 0.14, 2.2 * (0.3 + e.tell), 0.2, 0.15);
      }
    }
  }

  private syncShots(world: World, dt: number): void {
    const list = world.projectiles;
    const n = Math.min(list.length, 420);
    for (let i = 0; i < n; i++) {
      const pr = list[i];
      const sp = Math.hypot(pr.vel.x, pr.vel.y, pr.vel.z) || 1;
      tmpV.set(pr.pos.x, pr.pos.y, pr.pos.z);
      tmpV2.set(pr.vel.x / sp, pr.vel.y / sp, pr.vel.z / sp);
      tmpQ.setFromUnitVectors(Z_AXIS, tmpV2);
      const r = pr.radius;
      if (pr.kind === 'bolt') tmpS.set(r * 0.75, r * 0.75, r * 3.2);
      else if (pr.kind === 'rocket') tmpS.set(r * 0.9, r * 0.9, r * 2.2);
      else if (pr.kind === 'orb') tmpS.setScalar(r * (0.95 + 0.12 * Math.sin(this.time * 14 + pr.id)));
      else tmpS.setScalar(r * 1.25);
      tmpM.compose(tmpV, tmpQ, tmpS);
      this.shots.setMatrixAt(i, tmpM);
      const [cr, cg, cb] = rgbOf(pr.color, pr.owner === 1 ? 3 : 2.8);
      this.shots.setColorAt(i, tmpC.setRGB(cr + 0.35, cg + 0.35, cb + 0.35));
      // 尾を引く光の粒
      if (dt > 0 && (pr.kind !== 'orb' || (pr.id + this.stamp) % 3 === 0)) {
        const k = pr.kind === 'rocket' ? 2 : 1;
        for (let j = 0; j < k; j++) {
          const big = pr.kind === 'rocket' || pr.kind === 'plasma';
          this.particles.spawn(
            pr.pos.x - tmpV2.x * r * 1.5 + (Math.random() - 0.5) * r,
            pr.pos.y - tmpV2.y * r * 1.5 + (Math.random() - 0.5) * r,
            pr.pos.z - tmpV2.z * r * 1.5 + (Math.random() - 0.5) * r,
            (Math.random() - 0.5) * 1.2,
            (Math.random() - 0.5) * 1.2,
            (Math.random() - 0.5) * 1.2,
            big ? 0.45 : 0.22,
            big ? 0.24 : 0.12,
            pr.kind === 'rocket' ? 3 : cr * 0.8,
            pr.kind === 'rocket' ? 1.4 : cg * 0.8,
            pr.kind === 'rocket' ? 0.4 : cb * 0.8,
            1.5,
          );
        }
      }
    }
    this.shots.count = n;
    this.shots.instanceMatrix.needsUpdate = true;
    if (this.shots.instanceColor) this.shots.instanceColor.needsUpdate = true;
  }

  private syncOrbs(world: World): void {
    const list = world.pickups;
    const n = Math.min(list.length, 64);
    for (let i = 0; i < n; i++) {
      const k = list[i];
      const blink = k.life < 3 && Math.sin(k.life * 18) < 0;
      const s = blink ? 0 : 0.26 + 0.05 * Math.sin(this.time * 6 + k.id);
      tmpV.set(k.pos.x, k.pos.y, k.pos.z);
      tmpQ.setFromAxisAngle(THREE.Object3D.DEFAULT_UP, this.time * 2.4 + k.id);
      tmpS.set(s, s * 1.5, s);
      tmpM.compose(tmpV, tmpQ, tmpS);
      this.orbs.setMatrixAt(i, tmpM);
      if (k.kind === 'health') this.orbs.setColorAt(i, tmpC.setRGB(0.5, 3, 1.1));
      else this.orbs.setColorAt(i, tmpC.setRGB(3, 2.4, 0.5));
      if (!blink && (k.id + this.stamp) % 6 === 0) this.particles.spawn(k.pos.x, k.pos.y, k.pos.z, (Math.random() - 0.5) * 0.8, 0.8 + Math.random(), (Math.random() - 0.5) * 0.8, 0.5, 0.08, 0.4, 2.4, 0.9, 1);
    }
    for (let i = n; i < this.orbs.count; i++) this.orbs.setMatrixAt(i, ZERO_M);
    this.orbs.count = n;
    this.orbs.instanceMatrix.needsUpdate = true;
    if (this.orbs.instanceColor) this.orbs.instanceColor.needsUpdate = true;
  }

  dispose(): void {
    this.reset();
    this.particles.dispose();
    this.beams.dispose();
    this.rings.dispose();
    this.debris.dispose();
    this.flashes.dispose();
    this.partTex.dispose();
    this.shots.geometry.dispose();
    (this.shots.material as THREE.Material).dispose();
    this.orbs.geometry.dispose();
    (this.orbs.material as THREE.Material).dispose();
    this.viewmodel.dispose();
    this.lib.dispose();
    this.arena.dispose();
    this.sky.dispose();
    this.composer.dispose();
    this.renderer.dispose();
  }
}

function findEnemy(world: World, id: number): Enemy | null {
  for (const e of world.enemies) if (e.id === id) return e;
  return null;
}
