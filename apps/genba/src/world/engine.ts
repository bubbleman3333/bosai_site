/** 3D の表示と、歩く・見る・使う操作 */
import { ACESFilmicToneMapping, AmbientLight, Color, CylinderGeometry, DirectionalLight, Fog, Group, HemisphereLight, Mesh, MeshBasicMaterial, PCFShadowMap, PerspectiveCamera, PMREMGenerator, Scene, Sprite, SpriteMaterial, Vector3, WebGLRenderer, CanvasTexture, SRGBColorSpace } from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import type { ProjectId } from '../sim/types.ts';
import { sky } from '../ui/art.tsx';
import { dropMaterials, type Spot } from './kit.ts';
import { CAST, dropPeople, Person } from './person.ts';
import { build, dropPlace, type Built, type Cast } from './places.ts';
import type { Place } from './route.ts';
import type { ShotDef } from './shots.ts';
import { dropTextures } from './textures.ts';

const R = 0.24;
const EYE = 1.58;
const LOOK = 0.0023;
const PITCH = 1.35;
const clamp = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x));
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export type Hooks = {
  onPrompt: (s: Spot | null) => void;
  onUse: (id: string) => void;
  onStep: () => void;
  onLock: (locked: boolean) => void;
  /** 目的地までの距離と、画面の向きから見た角度（右が正） */
  onGuide: (dist: number, angle: number) => void;
};
let can: boolean | null = null;
/** 1 回だけ調べて、使った描画の場所はすぐ返す（作りすぎると、ゲームの画面のほうが消される） */
export function has3D(): boolean {
  if (can !== null) return can;
  try {
    const gl = document.createElement('canvas').getContext('webgl2');
    can = !!gl;
    gl?.getExtension('WEBGL_lose_context')?.loseContext();
  } catch {
    can = false;
  }
  return can;
}

export class World {
  private readonly r: WebGLRenderer;
  private readonly scene = new Scene();
  private readonly cam = new PerspectiveCamera(68, 1, 0.05, 260);
  private readonly hemi = new HemisphereLight('#ffffff', '#8b8478', 1);
  private readonly fill = new AmbientLight('#ffffff', 0.2);
  private readonly sun = new DirectionalLight('#fff3dc', 3);
  private readonly mark = new Group();
  private readonly calls = new Map<string, Sprite>();
  private readonly hands = new Group();
  private readonly hooks: Hooks;
  private readonly canvas: HTMLCanvasElement;
  private readonly off: (() => void)[] = [];
  private readonly keys = new Set<string>();
  private built: Built | null = null;
  private pos = new Vector3(0, EYE, 0);
  private yaw = 0;
  private pitch = 0;
  private bob = 0;
  private walked = 0;
  private control = false;
  private aim: { pos: Vector3; look: Vector3 } | null = null;
  /** 会話のとき、相手が箱の上に見えるように、画面の中心を上へずらす */
  private dolly: { d: ShotDef; t: number } | null = null;
  private readonly kept = new Map<string, Built>();
  private readonly actors = new Map<string, Person>();
  private keptKey = '';
  private shotAt = 0;
  private lift = 0;
  private lifted = false;
  private wanted = false;
  private usable = new Set<string>();
  private target: string | null = null;
  private prompt: Spot | null = null;
  private raf = 0;
  private last = 0;
  private t = 0;
  private level = 0;
  private slow = 0;
  private frames = 0;
  private guideAt = 0;
  private readonly still: boolean;
  /** 画面のスティック（-1〜1） */
  readonly stick = { x: 0, y: 0 };

  constructor(canvas: HTMLCanvasElement, hooks: Hooks) {
    this.canvas = canvas;
    this.hooks = hooks;
    this.still = matchMedia('(prefers-reduced-motion: reduce)').matches;
    this.r = new WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.r.toneMapping = ACESFilmicToneMapping;
    this.r.shadowMap.enabled = true;
    this.r.shadowMap.type = PCFShadowMap;
    this.r.shadowMap.autoUpdate = false;
    const pm = new PMREMGenerator(this.r);
    this.scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
    pm.dispose();
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(2048, 2048);
    this.sun.shadow.bias = -0.0006;
    this.sun.shadow.normalBias = 0.03;
    this.cam.rotation.order = 'YXZ';
    this.scene.add(this.hemi, this.fill, this.sun, this.sun.target, this.mark, this.cam, this.hands);
    const mm = new MeshBasicMaterial({ color: '#ffc247', depthTest: false, transparent: true, opacity: 0.95 });
    const cone = new Mesh(new CylinderGeometry(0.085, 0.001, 0.16, 4), mm);
    cone.renderOrder = 20;
    this.mark.add(cone);
    this.mark.visible = false;
    this.resize();
    this.listen();
    this.raf = requestAnimationFrame(this.frame);
  }

  private listen(): void {
    const on = (t: EventTarget, k: string, f: (e: never) => void, o?: AddEventListenerOptions) => {
      t.addEventListener(k, f as EventListener, o);
      this.off.push(() => t.removeEventListener(k, f as EventListener, o));
    };
    on(window, 'resize', () => this.resize());
    on(window, 'blur', () => this.keys.clear());
    on(document, 'keyup', (e: KeyboardEvent) => this.keys.delete(e.code));
    on(document, 'keydown', (e: KeyboardEvent) => {
      if (!this.control || e.ctrlKey || e.metaKey || e.altKey) return;
      const el = e.target as HTMLElement;
      const ui = !!el.closest?.('button, input, select, a');
      if (['KeyE', 'KeyF'].includes(e.code) || (!ui && ['Enter', 'Space'].includes(e.code))) {
        e.preventDefault();
        if (!e.repeat) this.use();
        return;
      }
      if (el.closest?.('select, input')) return;
      if (/^(Key[WASD]|Arrow|Shift)/.test(e.code)) {
        this.keys.add(e.code);
        if (e.code.startsWith('Arrow')) e.preventDefault();
      }
    });
    on(document, 'mousemove', (e: MouseEvent) => {
      if (document.pointerLockElement === this.canvas && Math.abs(e.movementX) < 500) this.turn(-e.movementX * LOOK, -e.movementY * LOOK);
    });
    on(document, 'pointerlockchange', () => {
      const on = document.pointerLockElement === this.canvas;
      // 会話で自動的に放したときは、終わったらまた固定する。Esc で放したときは固定しない
      if (on) this.wanted = true;
      else if (this.control) this.wanted = false;
      this.hooks.onLock(on);
    });
    // 固定できないとき・タッチのときは、なぞって見まわす
    let id = -1;
    let x = 0;
    let y = 0;
    let moved = 0;
    on(this.canvas, 'pointerdown', (e: PointerEvent) => {
      if (!this.control) return;
      if (document.pointerLockElement === this.canvas) return void (e.button === 0 && this.use());
      id = e.pointerId;
      moved = 0;
      [x, y] = [e.clientX, e.clientY];
      try {
        this.canvas.setPointerCapture(id);
      } catch {
        // 取れなくても、なぞる操作はできる
      }
    });
    on(this.canvas, 'pointermove', (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      const k = e.pointerType === 'touch' ? 0.0052 : 0.004;
      this.turn((e.clientX - x) * k, (e.clientY - y) * k);
      moved += Math.abs(e.clientX - x) + Math.abs(e.clientY - y);
      [x, y] = [e.clientX, e.clientY];
    });
    on(this.canvas, 'pointerup', (e: PointerEvent) => {
      if (e.pointerId !== id) return;
      id = -1;
      if (moved > 8 || !this.control) return;
      if (e.pointerType === 'mouse') this.lock();
      else this.use();
    });
    on(this.canvas, 'pointercancel', () => (id = -1));
    on(this.canvas, 'webglcontextlost', (e: Event) => e.preventDefault());
  }
  private turn(dx: number, dy: number): void {
    if (!this.control) return;
    this.yaw += dx;
    this.pitch = clamp(this.pitch + dy, -PITCH, PITCH);
  }
  lock(): void {
    if (!matchMedia('(pointer: fine)').matches) return;
    try {
      void Promise.resolve(this.canvas.requestPointerLock?.()).catch(() => {});
    } catch {
      // 固定できない環境では、なぞって見まわす
    }
  }
  unlock(): void {
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
  }
  use(): void {
    if (this.control && this.prompt) this.hooks.onUse(this.prompt.id);
  }

  load(place: Place, project: ProjectId, t: number, at?: string): void {
    if (this.built) {
      this.scene.remove(this.built.group);
      dropPlace(this.built);
    }
    const b = build(place, project);
    this.built = b;
    this.scene.add(b.group);
    this.aim = null;
    this.mark.visible = false;
    this.keys.clear();
    this.pos.set(b.start.x, EYE, b.start.z);
    this.yaw = b.start.yaw;
    this.pitch = -0.04;
    for (const p of b.people) p.group.updateMatrixWorld();
    if (b.clockAt) {
      this.hands.position.copy(b.clockAt);
      this.hands.rotation.set(0, b.clockAt.ry ?? 0, 0);
      if (!this.hands.children.length) {
        const m = new MeshBasicMaterial({ color: '#1c2226' });
        for (const [w, l] of [[0.012, 0.1], [0.008, 0.145]]) {
          const g = new Group();
          const c = new Mesh(new CylinderGeometry(w / 2, w / 2, l, 6), m);
          c.position.y = l / 2;
          g.add(c);
          g.position.z = 0.035;
          this.hands.add(g);
        }
      }
    }
    this.hands.visible = !!b.clockAt;
    this.setTime(t);
    if (at) this.moveTo(at);
  }
  /** 時刻に合わせて、空・日差し・窓明かりを変える */
  setTime(t: number): void {
    const b = this.built;
    if (!b) return;
    const [a, c] = sky(t);
    const night = t >= 1080 ? 1 : t >= 1050 ? 0.6 : 0;
    const low = t >= 960 && t < 1080;
    this.scene.background = this.skyTex(a, c);
    this.scene.fog = new Fog(new Color(c), 60, 250);
    this.sun.position.copy(b.sun).normalize().multiplyScalar(40);
    if (low) this.sun.position.y *= 0.55;
    this.sun.color.set(low ? '#ffb67a' : t < 420 ? '#ffc9a0' : '#fff1da');
    this.sun.intensity = night === 1 ? 0 : (low ? 2 : 3.1);
    const s = this.sun.shadow.camera;
    s.left = s.bottom = -b.span;
    s.right = s.top = b.span;
    s.near = 1;
    s.far = 90;
    s.updateProjectionMatrix();
    // 屋内は照明があるので、夜でも明るさはあまり変わらない
    const out = 1 - 0.75 * night;
    this.hemi.intensity = 1.15 * b.indoor + 1.2 * (1 - b.indoor) * out;
    this.hemi.groundColor.set(b.indoor > 0.4 ? '#d3cec2' : '#8b8478');
    this.hemi.color.set(b.indoor > 0.7 ? '#fffdf6' : '#eaf3ff');
    this.fill.intensity = 0.35 * b.indoor + 0.12;
    this.scene.environmentIntensity = 0.42 * b.indoor + 0.55 * (1 - b.indoor) * out;
    this.r.toneMappingExposure = b.indoor > 0.7 ? 0.98 : 0.92;
    for (const m of b.lit) m.emissiveIntensity = night * 0.9 + (low ? 0.15 : 0);
    const [h, m] = this.hands.children;
    if (h) (h.rotation.z = -((t / 60) % 12) * (Math.PI / 6), m.rotation.z = -(t % 60) * (Math.PI / 30));
    this.r.shadowMap.needsUpdate = true;
  }
  private skies = new Map<string, CanvasTexture>();
  private skyTex(a: string, c: string): CanvasTexture {
    const hit = this.skies.get(a);
    if (hit) return hit;
    const e = document.createElement('canvas');
    e.width = 4;
    e.height = 256;
    const g = e.getContext('2d')!;
    const l = g.createLinearGradient(0, 0, 0, 256);
    l.addColorStop(0, a);
    l.addColorStop(0.62, c);
    l.addColorStop(1, c);
    g.fillStyle = l;
    g.fillRect(0, 0, 4, 256);
    const t = new CanvasTexture(e);
    t.colorSpace = SRGBColorSpace;
    this.skies.set(a, t);
    return t;
  }
  cast(c: Cast): void {
    this.built?.cast?.(c);
    this.r.shadowMap.needsUpdate = true;
  }
  signal(s: string): void {
    this.built?.signal?.(s);
  }
  spot(id: string): Spot | undefined {
    return this.built?.spots.find((s) => s.id === id);
  }
  setTarget(id: string | null, usable: string[], calling: string[]): void {
    this.target = id;
    this.usable = new Set(usable);
    const s = id ? this.spot(id) : undefined;
    this.mark.visible = !!s;
    if (s) this.mark.position.copy(s.at);
    for (const x of this.calls.values()) this.scene.remove(x);
    this.calls.clear();
    for (const c of calling) {
      const p = this.spot(c);
      if (!p) continue;
      const sp = new Sprite(new SpriteMaterial({ map: this.bubble(), depthTest: false, transparent: true }));
      sp.scale.setScalar(0.3);
      sp.position.copy(p.at).y += 0.42;
      sp.renderOrder = 21;
      this.scene.add(sp);
      this.calls.set(c, sp);
    }
  }
  private bub: CanvasTexture | null = null;
  private bubble(): CanvasTexture {
    if (this.bub) return this.bub;
    const e = document.createElement('canvas');
    e.width = e.height = 128;
    const g = e.getContext('2d')!;
    g.fillStyle = '#c23b2e';
    g.beginPath();
    g.arc(64, 56, 50, 0, 7);
    g.moveTo(48, 98);
    g.lineTo(80, 98);
    g.lineTo(64, 126);
    g.fill();
    g.fillStyle = '#fff';
    g.fillRect(56, 26, 16, 40);
    g.fillRect(56, 74, 16, 14);
    this.bub = new CanvasTexture(e);
    this.bub.colorSpace = SRGBColorSpace;
    return this.bub;
  }
  setControl(on: boolean): void {
    if (on === this.control) return;
    if (on) this.aim = null;
    this.control = on;
    if (on && this.wanted) this.lock();
    if (!on) {
      this.keys.clear();
      this.stick.x = this.stick.y = 0;
      this.unlock();
    }
  }
  /** ストーリーの場面。歩かずに、カメラが動いて見せる。作った場所は取っておき、切りかえを速くする */
  shoot(s: ShotDef): void {
    const key = `${s.place}:${s.project}`;
    if (key !== this.keptKey) {
      if (this.built) this.scene.remove(this.built.group);
      const b = this.kept.get(key) ?? build(s.place, s.project);
      this.kept.set(key, b);
      this.built = b;
      this.keptKey = key;
      this.scene.add(b.group);
      this.hands.visible = false;
      this.mark.visible = false;
    }
    const b = this.built!;
    b.cast?.('story');
    for (const p of this.actors.values()) p.group.visible = false;
    for (const a of s.people) {
      const id = `${a.who}:${a.pose}`;
      let p = this.actors.get(id);
      if (!p) this.actors.set(id, (p = new Person(CAST[a.who], a.pose)));
      p.group.position.set(a.x, 0, a.z);
      p.group.rotation.y = a.ry;
      p.group.visible = true;
      this.scene.add(p.group);
    }
    this.setTime(s.t);
    this.shotAt = performance.now();
    this.dolly = { d: s, t: this.still ? 99 : 0 };
  }
  talking(on: boolean): void {
    this.lifted = on;
  }
  /** 席に着く・相手を見る。null で立ち上がる */
  focus(id: string | null, look?: { x: number; y: number; z: number }): void {
    const s = id ? this.spot(id) : undefined;
    if (!s) {
      this.aim = null;
      return;
    }
    const pos = s.seat ? new Vector3(s.seat.x, s.seat.y, s.seat.z) : this.pos.clone();
    this.aim = { pos, look: look ? new Vector3(look.x, look.y, look.z) : (s.look ?? s.at).clone() };
    if (this.still) this.snap();
  }
  private snap(): void {
    if (!this.aim) return;
    this.pos.copy(this.aim.pos);
    const [y, p] = this.toward(this.aim.look);
    this.yaw = y;
    this.pitch = p;
  }
  private toward(v: Vector3): [number, number] {
    const d = v.clone().sub(this.aim?.pos ?? this.pos);
    return [Math.atan2(-d.x, -d.z), Math.atan2(d.y, Math.hypot(d.x, d.z))];
  }
  /** 使える場所の前へ移る（近道・席を立つとき） */
  moveTo(id: string): void {
    const s = this.spot(id);
    if (!s) return;
    this.aim = null;
    this.pos.set(s.stand.x, EYE, s.stand.z);
    [this.yaw, this.pitch] = this.toward(s.at);
  }
  /** 立ち位置から、行ける場所をたどる（テスト用）。届かない場所の名前を返す */
  unreachable(): string[] {
    const b = this.built!;
    const step = 0.2;
    const seen = new Set<string>();
    const todo = [[0, 0]];
    seen.add('0,0');
    const ok = new Set<string>();
    while (todo.length) {
      const [i, j] = todo.pop()!;
      const x = this.pos.x + i * step;
      const z = this.pos.z + j * step;
      for (const s of b.spots) if (Math.hypot(s.at.x - x, s.at.z - z) < s.reach - 0.15) ok.add(s.id);
      for (const [di, dj] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        const k = `${i + di},${j + dj}`;
        if (seen.has(k) || seen.size > 40000 || this.blocked(x + di * step, z + dj * step)) continue;
        seen.add(k);
        todo.push([i + di, j + dj]);
      }
    }
    return b.spots.filter((s) => !ok.has(s.id)).map((s) => s.id);
  }
  /** 近道の行き先が、ものの中に入っていないか（テスト用） */
  badStands(): string[] {
    return this.built!.spots.filter((s) => this.blocked(s.stand.x, s.stand.z)).map((s) => s.id);
  }
  get state() {
    return { x: this.pos.x, z: this.pos.z, yaw: this.yaw, prompt: this.prompt?.id ?? null, draws: this.r.info.render.calls, tris: this.r.info.render.triangles, level: this.level };
  }
  private blocked(x: number, z: number): boolean {
    return this.built!.solids.some((s) => s.on && x > s.x0 - R && x < s.x1 + R && z > s.z0 - R && z < s.z1 + R);
  }

  private frame = (now: number): void => {
    this.raf = requestAnimationFrame(this.frame);
    const raw = (now - this.last) / 1000;
    const dt = Math.min(0.05, raw);
    this.last = now;
    const b = this.built;
    if (!b || document.hidden) return;
    this.t += dt;
    this.move(dt);
    b.update?.(this.t, dt, this.pos, this.still);
    for (const p of b.people) if (p.group.visible) p.update(this.t, dt, this.still);
    for (const p of this.actors.values()) if (p.group.visible) p.update(this.t, dt, this.still);
    if (!this.dolly) this.seek();
    // 目印
    const s = this.mark.visible ? this.spot(this.target!) : undefined;
    if (s) {
      const d = Math.hypot(s.at.x - this.pos.x, s.at.z - this.pos.z);
      this.mark.position.y = s.at.y + 0.34 + (this.still ? 0 : Math.sin(this.t * 3.2) * 0.04);
      this.mark.rotation.y = this.t * (this.still ? 0 : 1.4);
      this.mark.scale.setScalar(clamp(d / 5, 0.7, 2.6));
      this.mark.children[0].visible = this.control;
      if (now > this.guideAt) {
        this.guideAt = now + 120;
        this.hooks.onGuide(d, wrap(this.yaw - this.toward(s.at)[0]));
      }
    }
    for (const s of this.calls.values()) s.visible = this.control;
    this.r.render(this.scene, this.cam);
    this.adapt(raw);
  };
  private move(dt: number): void {
    const k = this.keys;
    if (this.dolly) {
      const { d } = this.dolly;
      this.dolly.t += Math.min(0.25, Math.max(dt, (performance.now() - this.shotAt) / 1000));
      this.shotAt = performance.now();
      const q = 1 - (1 - Math.min(1, this.dolly.t / (d.dur ?? 2.2))) ** 3;
      this.pos.set(d.from[0], d.from[1], d.from[2]).lerp(new Vector3(...d.to), q);
      const v = new Vector3(...d.look).sub(this.pos);
      this.yaw = Math.atan2(-v.x, -v.z);
      this.pitch = Math.atan2(v.y, Math.hypot(v.x, v.z));
    } else if (this.aim) {
      const q = 1 - Math.exp(-dt * 5.5);
      this.pos.lerp(this.aim.pos, q);
      const [y, p] = this.toward(this.aim.look);
      this.yaw += wrap(y - this.yaw) * q;
      this.pitch += (p - this.pitch) * q;
    } else if (this.control) {
      const turn = (k.has('ArrowLeft') ? 1 : 0) - (k.has('ArrowRight') ? 1 : 0);
      this.yaw += turn * dt * 1.9;
      let f = (k.has('KeyW') || k.has('ArrowUp') ? 1 : 0) - (k.has('KeyS') || k.has('ArrowDown') ? 1 : 0) - this.stick.y;
      let s = (k.has('KeyD') ? 1 : 0) - (k.has('KeyA') ? 1 : 0) + this.stick.x;
      const l = Math.hypot(f, s);
      if (l > 1) (f /= l, s /= l);
      const v = (k.has('ShiftLeft') || k.has('ShiftRight') ? 4.4 : 2.7) * dt;
      const dx = (-Math.sin(this.yaw) * f + Math.cos(this.yaw) * s) * v;
      const dz = (-Math.cos(this.yaw) * f - Math.sin(this.yaw) * s) * v;
      const { x, z } = this.pos;
      // 軸ごとに確かめて、壁にそってすべる
      if (dx && !this.blocked(x + dx, z)) this.pos.x += dx;
      if (dz && !this.blocked(this.pos.x, z + dz)) this.pos.z += dz;
      const went = Math.hypot(this.pos.x - x, this.pos.z - z);
      this.walked += went;
      if (went > 0.0005) this.bob += went * 4.6;
      if (this.walked > 0.72) {
        this.walked = 0;
        this.hooks.onStep();
      }
      this.pos.y += (EYE - this.pos.y) * Math.min(1, dt * 7);
    }
    this.cam.position.copy(this.pos);
    if (!this.still && !this.aim && !this.dolly) this.cam.position.y += Math.sin(this.bob * 2) * 0.014;
    if (!this.still && this.spot('strap')) this.cam.position.y += Math.sin(this.t * 7.3) * 0.004;
    this.cam.rotation.set(this.pitch, this.yaw, 0);
    const to = this.lifted ? 1 : 0;
    if (Math.abs(to - this.lift) > 0.002) {
      this.lift = this.still ? to : this.lift + (to - this.lift) * (1 - Math.exp(-dt * 6));
      this.view();
    }
  }
  /** いま使える、いちばん近い・正面のもの */
  private seek(): void {
    let best: Spot | null = null;
    let score = 0;
    if (this.control) for (const s of this.built!.spots) {
      if (!this.usable.has(s.id)) continue;
      const dx = s.at.x - this.pos.x;
      const dz = s.at.z - this.pos.z;
      const d = Math.hypot(dx, dz);
      if (d > s.reach) continue;
      const face = d < 0.5 ? 1 : (-Math.sin(this.yaw) * dx - Math.cos(this.yaw) * dz) / d;
      if (face < 0.35) continue;
      const v = face + (s.id === this.target ? 0.5 : 0) + (1 - d / s.reach) * 0.5;
      if (v > score) [score, best] = [v, s];
    }
    if (best !== this.prompt) {
      this.prompt = best;
      this.hooks.onPrompt(best);
    }
  }
  /** 重いときは、きめ細かさを自動で下げる */
  private adapt(raw: number): void {
    if (raw > 1) return;
    this.frames++;
    this.slow += raw;
    if (this.frames < 30) return;
    const avg = this.slow / this.frames;
    this.frames = this.slow = 0;
    if (avg > 0.03 && this.level < 4) {
      this.level++;
      if (this.level === 2) {
        this.sun.shadow.mapSize.set(1024, 1024);
        this.sun.shadow.map?.dispose();
        this.sun.shadow.map = null;
        this.r.shadowMap.needsUpdate = true;
      }
      this.resize();
      // 大きさを変えると画面が消えるので、すぐに描き直す
      this.r.render(this.scene, this.cam);
    }
  }
  private view(): void {
    const w = this.canvas.clientWidth || innerWidth;
    const h = this.canvas.clientHeight || innerHeight;
    if (this.lift > 0.01) this.cam.setViewOffset(w, h, 0, h * 0.24 * this.lift, w, h);
    else this.cam.clearViewOffset();
  }
  private resize(): void {
    const w = this.canvas.clientWidth || innerWidth;
    const h = this.canvas.clientHeight || innerHeight;
    this.r.setPixelRatio(Math.min(devicePixelRatio, 2) * [1, 0.8, 0.65, 0.5, 0.38][this.level]);
    this.r.setSize(w, h, false);
    this.cam.aspect = w / h;
    this.cam.fov = w < h ? 78 : 66;
    this.cam.updateProjectionMatrix();
    this.view();
  }
  dispose(): void {
    cancelAnimationFrame(this.raf);
    this.unlock();
    this.off.forEach((f) => f());
    if (this.built) dropPlace(this.built);
    for (const b of this.kept.values()) dropPlace(b);
    for (const p of this.actors.values()) p.group.traverse((o) => o instanceof Mesh && o.geometry.dispose());
    dropMaterials();
    dropPeople();
    dropTextures();
    for (const s of this.skies.values()) s.dispose();
    this.bub?.dispose();
    this.scene.environment?.dispose();
    this.sun.shadow.map?.dispose();
    this.r.dispose();
    this.r.forceContextLoss();
  }
}
