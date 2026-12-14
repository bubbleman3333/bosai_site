/**
 * 演出の部品: 光の粒（パーティクル）、光線（曳光・レーザー・電撃）、衝撃波の輪、破片、一瞬の光、光の玉。
 * どれも最初に決まった数だけ作って使い回す（プレイ中にメモリを確保しない）。
 */
import * as THREE from 'three';
import { beamTexture, flashTexture, glowTexture } from './textures.ts';

const tmpA = new THREE.Vector3();
const tmpB = new THREE.Vector3();
const tmpC = new THREE.Vector3();
const tmpM = new THREE.Matrix4();
const tmpQ = new THREE.Quaternion();
const tmpS = new THREE.Vector3();
const tmpE = new THREE.Euler();

// ------------------------------------------------------------------ 光の粒
export class Particles {
  readonly points: THREE.Points;
  private readonly n: number;
  private readonly pos: Float32Array;
  private readonly col: Float32Array;
  private readonly size: Float32Array;
  private readonly vel: Float32Array;
  private readonly life: Float32Array;
  private readonly max: Float32Array;
  private readonly base: Float32Array;
  private readonly drag: Float32Array;
  private readonly grav: Float32Array;
  private readonly rgb: Float32Array;
  private next = 0;
  private readonly mat: THREE.ShaderMaterial;
  private readonly geo: THREE.BufferGeometry;

  constructor(n: number, tex: THREE.Texture) {
    this.n = n;
    this.pos = new Float32Array(n * 3);
    this.col = new Float32Array(n * 3);
    this.size = new Float32Array(n);
    this.vel = new Float32Array(n * 3);
    this.life = new Float32Array(n);
    this.max = new Float32Array(n);
    this.base = new Float32Array(n);
    this.drag = new Float32Array(n);
    this.grav = new Float32Array(n);
    this.rgb = new Float32Array(n * 3);
    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('size', new THREE.BufferAttribute(this.size, 1).setUsage(THREE.DynamicDrawUsage));
    this.mat = new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTex: { value: tex }, uScale: { value: 600 } },
      vertexShader: /* glsl */ `
        attribute float size; attribute vec3 color; varying vec3 vColor; uniform float uScale;
        void main(){
          vColor = color;
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          gl_Position = projectionMatrix * mv;
          gl_PointSize = min(size * uScale / max(-mv.z, 0.2), 300.0);
        }`,
      fragmentShader: /* glsl */ `
        uniform sampler2D uTex; varying vec3 vColor;
        void main(){ float a = texture2D(uTex, gl_PointCoord).a; gl_FragColor = vec4(vColor * a, 1.0); }`,
    });
    this.points = new THREE.Points(this.geo, this.mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 10;
  }

  /** drag: 速度の減り方、grav: 重力の倍率 */
  spawn(x: number, y: number, z: number, vx: number, vy: number, vz: number, life: number, size: number, r: number, g: number, b: number, drag = 0, grav = 0): void {
    const i = this.next;
    this.next = (i + 1) % this.n;
    const j = i * 3;
    this.pos[j] = x;
    this.pos[j + 1] = y;
    this.pos[j + 2] = z;
    this.vel[j] = vx;
    this.vel[j + 1] = vy;
    this.vel[j + 2] = vz;
    this.rgb[j] = r;
    this.rgb[j + 1] = g;
    this.rgb[j + 2] = b;
    this.life[i] = life;
    this.max[i] = life;
    this.base[i] = size;
    this.drag[i] = drag;
    this.grav[i] = grav;
  }

  /** 中心から四方へ飛び散る粒 */
  burst(x: number, y: number, z: number, count: number, speed: number, life: number, size: number, r: number, g: number, b: number, drag = 2, grav = 0, up = 0): void {
    for (let i = 0; i < count; i++) {
      const u = Math.random() * 2 - 1;
      const a = Math.random() * Math.PI * 2;
      const s = Math.sqrt(1 - u * u);
      const sp = speed * (0.35 + Math.random() * 0.65);
      this.spawn(x, y, z, Math.cos(a) * s * sp, u * sp + up, Math.sin(a) * s * sp, life * (0.5 + Math.random() * 0.5), size * (0.6 + Math.random() * 0.8), r, g, b, drag, grav);
    }
  }

  update(dt: number, viewportH: number, fovRad: number): void {
    this.mat.uniforms.uScale.value = viewportH / (2 * Math.tan(fovRad / 2));
    const { pos, vel, life, max, base, size, col, rgb, drag, grav } = this;
    for (let i = 0; i < this.n; i++) {
      if (life[i] <= 0) {
        if (size[i] !== 0) size[i] = 0;
        continue;
      }
      life[i] -= dt;
      const j = i * 3;
      if (life[i] <= 0) {
        size[i] = 0;
        pos[j + 1] = -1000;
        continue;
      }
      const d = Math.max(0, 1 - drag[i] * dt);
      vel[j] *= d;
      vel[j + 1] = vel[j + 1] * d - 9.8 * grav[i] * dt;
      vel[j + 2] *= d;
      pos[j] += vel[j] * dt;
      pos[j + 1] += vel[j + 1] * dt;
      pos[j + 2] += vel[j + 2] * dt;
      if (grav[i] > 0 && pos[j + 1] < 0.03) {
        pos[j + 1] = 0.03;
        vel[j + 1] *= -0.4;
      }
      const k = life[i] / max[i];
      size[i] = base[i] * (0.35 + 0.65 * k);
      const f = k * k;
      col[j] = rgb[j] * f;
      col[j + 1] = rgb[j + 1] * f;
      col[j + 2] = rgb[j + 2] * f;
    }
    this.geo.attributes.position.needsUpdate = true;
    this.geo.attributes.color.needsUpdate = true;
    this.geo.attributes.size.needsUpdate = true;
  }

  dispose(): void {
    this.geo.dispose();
    this.mat.dispose();
  }
}

// ------------------------------------------------------------------ 光線
type Beam = { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; life: number; max: number; width: number; a: THREE.Vector3; b: THREE.Vector3; r: number; g: number; bl: number };

export class Beams {
  readonly group = new THREE.Group();
  private readonly pool: Beam[] = [];
  private readonly now: Beam[] = [];
  private nowUsed = 0;
  private next = 0;
  private readonly geo = new THREE.PlaneGeometry(1, 1);
  private readonly tex = beamTexture();

  constructor(count: number, nowCount: number) {
    for (let i = 0; i < count + nowCount; i++) {
      const mat = new THREE.MeshBasicMaterial({ map: this.tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.visible = false;
      mesh.frustumCulled = false;
      mesh.renderOrder = 11;
      this.group.add(mesh);
      const b: Beam = { mesh, mat, life: 0, max: 1, width: 0.1, a: new THREE.Vector3(), b: new THREE.Vector3(), r: 1, g: 1, bl: 1 };
      (i < count ? this.pool : this.now).push(b);
    }
  }

  /** しばらく残って消える光線 */
  add(ax: number, ay: number, az: number, bx: number, by: number, bz: number, width: number, life: number, r: number, g: number, b: number): void {
    const be = this.pool[this.next];
    this.next = (this.next + 1) % this.pool.length;
    be.a.set(ax, ay, az);
    be.b.set(bx, by, bz);
    be.width = width;
    be.life = life;
    be.max = life;
    be.r = r;
    be.g = g;
    be.bl = b;
    be.mesh.visible = true;
  }

  /** この 1 コマだけ描く光線（照準線・レーザー） */
  line(ax: number, ay: number, az: number, bx: number, by: number, bz: number, width: number, r: number, g: number, b: number): void {
    if (this.nowUsed >= this.now.length) return;
    const be = this.now[this.nowUsed++];
    be.a.set(ax, ay, az);
    be.b.set(bx, by, bz);
    be.width = width;
    be.mat.color.setRGB(r, g, b);
    be.mesh.visible = true;
    be.life = 1;
  }

  private place(be: Beam, cam: THREE.Vector3, width: number): void {
    tmpA.subVectors(be.b, be.a);
    const len = tmpA.length();
    if (len < 1e-4) {
      be.mesh.visible = false;
      return;
    }
    tmpA.divideScalar(len);
    be.mesh.position.addVectors(be.a, be.b).multiplyScalar(0.5);
    tmpB.subVectors(cam, be.mesh.position).normalize();
    tmpC.crossVectors(tmpA, tmpB);
    if (tmpC.lengthSq() < 1e-6) tmpC.set(0, 1, 0);
    tmpC.normalize();
    tmpB.crossVectors(tmpA, tmpC);
    tmpM.makeBasis(tmpA, tmpC, tmpB);
    be.mesh.quaternion.setFromRotationMatrix(tmpM);
    be.mesh.scale.set(len, width, 1);
  }

  update(dt: number, cam: THREE.Vector3): void {
    for (const be of this.pool) {
      if (be.life <= 0) continue;
      be.life -= dt;
      if (be.life <= 0) {
        be.mesh.visible = false;
        continue;
      }
      const k = be.life / be.max;
      be.mat.color.setRGB(be.r * k, be.g * k, be.bl * k);
      this.place(be, cam, be.width * (0.4 + 0.6 * k));
    }
    for (let i = 0; i < this.now.length; i++) {
      const be = this.now[i];
      if (i < this.nowUsed) this.place(be, cam, be.width);
      else be.mesh.visible = false;
    }
    this.nowUsed = 0;
  }

  dispose(): void {
    this.geo.dispose();
    this.tex.dispose();
    for (const b of [...this.pool, ...this.now]) b.mat.dispose();
  }
}

// ------------------------------------------------------------------ 衝撃波の輪
type Ring = { mesh: THREE.Mesh; mat: THREE.MeshBasicMaterial; life: number; max: number; r0: number; r1: number; r: number; g: number; b: number; flat: boolean; rise: boolean };

export class Rings {
  readonly group = new THREE.Group();
  private readonly pool: Ring[] = [];
  private next = 0;
  private readonly geo = new THREE.RingGeometry(0.86, 1, 56);

  constructor(count: number) {
    for (let i = 0; i < count; i++) {
      const mat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
      const mesh = new THREE.Mesh(this.geo, mat);
      mesh.visible = false;
      mesh.renderOrder = 9;
      this.group.add(mesh);
      this.pool.push({ mesh, mat, life: 0, max: 1, r0: 0, r1: 1, r: 1, g: 1, b: 1, flat: true, rise: false });
    }
  }

  /** flat: 地面に寝かせる（false ならカメラを向く）。rise: だんだん明るくなる（攻撃の予告に使う） */
  add(x: number, y: number, z: number, r0: number, r1: number, life: number, r: number, g: number, b: number, flat = true, rise = false): void {
    const ri = this.pool[this.next];
    this.next = (this.next + 1) % this.pool.length;
    ri.mesh.position.set(x, y, z);
    ri.r0 = r0;
    ri.r1 = r1;
    ri.life = life;
    ri.max = life;
    ri.r = r;
    ri.g = g;
    ri.b = b;
    ri.flat = flat;
    ri.rise = rise;
    ri.mesh.visible = true;
    if (flat) ri.mesh.rotation.set(-Math.PI / 2, 0, 0);
  }

  update(dt: number, camQ: THREE.Quaternion): void {
    for (const ri of this.pool) {
      if (ri.life <= 0) continue;
      ri.life -= dt;
      if (ri.life <= 0) {
        ri.mesh.visible = false;
        continue;
      }
      const k = 1 - ri.life / ri.max;
      const e = ri.rise ? k : 1 - (1 - k) * (1 - k);
      ri.mesh.scale.setScalar(ri.r0 + (ri.r1 - ri.r0) * e);
      const f = ri.rise ? 0.2 + 0.8 * k : (1 - k) * (1 - k);
      ri.mat.color.setRGB(ri.r * f, ri.g * f, ri.b * f);
      if (!ri.flat) ri.mesh.quaternion.copy(camQ);
    }
  }

  dispose(): void {
    this.geo.dispose();
    for (const r of this.pool) r.mat.dispose();
  }
}

// ------------------------------------------------------------------ 破片
export class Debris {
  readonly mesh: THREE.InstancedMesh;
  private readonly n: number;
  private readonly p: Float32Array;
  private readonly v: Float32Array;
  private readonly rot: Float32Array;
  private readonly av: Float32Array;
  private readonly life: Float32Array;
  private readonly size: Float32Array;
  private next = 0;
  private readonly col = new THREE.Color();

  constructor(n: number) {
    this.n = n;
    this.p = new Float32Array(n * 3);
    this.v = new Float32Array(n * 3);
    this.rot = new Float32Array(n * 3);
    this.av = new Float32Array(n * 3);
    this.life = new Float32Array(n);
    this.size = new Float32Array(n * 3);
    const mat = new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.8, roughness: 0.4 });
    this.mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), mat, n);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    tmpM.makeScale(0, 0, 0);
    for (let i = 0; i < n; i++) {
      this.mesh.setMatrixAt(i, tmpM);
      this.mesh.setColorAt(i, this.col.setRGB(0.3, 0.3, 0.35));
    }
  }

  burst(x: number, y: number, z: number, count: number, speed: number, scale: number, color: number, dx = 0, dz = 0): void {
    for (let c = 0; c < count; c++) {
      const i = this.next;
      this.next = (i + 1) % this.n;
      const j = i * 3;
      const a = Math.random() * Math.PI * 2;
      const sp = speed * (0.3 + Math.random() * 0.7);
      this.p[j] = x + (Math.random() - 0.5) * scale * 2;
      this.p[j + 1] = y + (Math.random() - 0.5) * scale * 2;
      this.p[j + 2] = z + (Math.random() - 0.5) * scale * 2;
      this.v[j] = Math.cos(a) * sp + dx * speed * 0.6;
      this.v[j + 1] = 2 + Math.random() * speed * 0.8;
      this.v[j + 2] = Math.sin(a) * sp + dz * speed * 0.6;
      this.rot[j] = Math.random() * 6;
      this.rot[j + 1] = Math.random() * 6;
      this.rot[j + 2] = Math.random() * 6;
      this.av[j] = (Math.random() - 0.5) * 16;
      this.av[j + 1] = (Math.random() - 0.5) * 16;
      this.av[j + 2] = (Math.random() - 0.5) * 16;
      this.life[i] = 1.6 + Math.random() * 1.4;
      this.size[j] = scale * (0.25 + Math.random() * 0.55);
      this.size[j + 1] = scale * (0.12 + Math.random() * 0.35);
      this.size[j + 2] = scale * (0.25 + Math.random() * 0.55);
      if (Math.random() < 0.35) this.col.set(color).multiplyScalar(0.9);
      else this.col.setRGB(0.2, 0.23, 0.28);
      this.mesh.setColorAt(i, this.col);
    }
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  update(dt: number): void {
    let any = false;
    for (let i = 0; i < this.n; i++) {
      if (this.life[i] <= 0) continue;
      any = true;
      const j = i * 3;
      this.life[i] -= dt;
      if (this.life[i] <= 0) {
        tmpM.makeScale(0, 0, 0);
        this.mesh.setMatrixAt(i, tmpM);
        continue;
      }
      this.v[j + 1] -= 20 * dt;
      this.p[j] += this.v[j] * dt;
      this.p[j + 1] += this.v[j + 1] * dt;
      this.p[j + 2] += this.v[j + 2] * dt;
      if (this.p[j + 1] < 0.06) {
        this.p[j + 1] = 0.06;
        this.v[j + 1] *= -0.38;
        this.v[j] *= 0.6;
        this.v[j + 2] *= 0.6;
        this.av[j] *= 0.5;
        this.av[j + 1] *= 0.5;
        this.av[j + 2] *= 0.5;
      }
      this.rot[j] += this.av[j] * dt;
      this.rot[j + 1] += this.av[j + 1] * dt;
      this.rot[j + 2] += this.av[j + 2] * dt;
      const k = Math.min(1, this.life[i] / 0.5);
      tmpA.set(this.p[j], this.p[j + 1], this.p[j + 2]);
      tmpE.set(this.rot[j], this.rot[j + 1], this.rot[j + 2]);
      tmpQ.setFromEuler(tmpE);
      tmpS.set(this.size[j] * k, this.size[j + 1] * k, this.size[j + 2] * k);
      tmpM.compose(tmpA, tmpQ, tmpS);
      this.mesh.setMatrixAt(i, tmpM);
    }
    if (any) this.mesh.instanceMatrix.needsUpdate = true;
  }

  dispose(): void {
    this.mesh.geometry.dispose();
    (this.mesh.material as THREE.Material).dispose();
  }
}

// ------------------------------------------------------------------ 一瞬の光（点光源と、大きな光の玉）
type Flash = { light: THREE.PointLight; life: number; max: number; power: number };
type Glow = { sprite: THREE.Sprite; mat: THREE.SpriteMaterial; life: number; max: number; size: number; r: number; g: number; b: number; grow: number };

export class Flashes {
  readonly group = new THREE.Group();
  private readonly lights: Flash[] = [];
  private readonly glows: Glow[] = [];
  private nextGlow = 0;
  private readonly glowTex = glowTexture(128, 0.1);
  private readonly starTex = flashTexture();

  constructor(lights: number, glows: number) {
    for (let i = 0; i < lights; i++) {
      const light = new THREE.PointLight(0xffffff, 0, 30, 2);
      this.group.add(light);
      this.lights.push({ light, life: 0, max: 1, power: 0 });
    }
    for (let i = 0; i < glows; i++) {
      const mat = new THREE.SpriteMaterial({ map: this.glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, toneMapped: false });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      sprite.renderOrder = 12;
      this.group.add(sprite);
      this.glows.push({ sprite, mat, life: 0, max: 1, size: 1, r: 1, g: 1, b: 1, grow: 0 });
    }
  }

  light(x: number, y: number, z: number, color: number, power: number, life: number, range = 30): void {
    let best = this.lights[0];
    for (const f of this.lights) if (f.life < best.life) best = f;
    if (best.life > 0 && best.power * (best.life / best.max) > power) return;
    best.light.position.set(x, y, z);
    best.light.color.set(color);
    best.light.distance = range;
    best.life = life;
    best.max = life;
    best.power = power;
  }

  glow(x: number, y: number, z: number, size: number, life: number, r: number, g: number, b: number, star = false, grow = 0.6): void {
    const gl = this.glows[this.nextGlow];
    this.nextGlow = (this.nextGlow + 1) % this.glows.length;
    gl.sprite.position.set(x, y, z);
    gl.mat.map = star ? this.starTex : this.glowTex;
    gl.mat.rotation = Math.random() * Math.PI * 2;
    gl.life = life;
    gl.max = life;
    gl.size = size;
    gl.r = r;
    gl.g = g;
    gl.b = b;
    gl.grow = grow;
    gl.sprite.visible = true;
  }

  update(dt: number): void {
    for (const f of this.lights) {
      if (f.life <= 0) {
        if (f.light.intensity !== 0) f.light.intensity = 0;
        continue;
      }
      f.life -= dt;
      const k = Math.max(0, f.life / f.max);
      f.light.intensity = f.power * k * k;
    }
    for (const g of this.glows) {
      if (g.life <= 0) continue;
      g.life -= dt;
      if (g.life <= 0) {
        g.sprite.visible = false;
        continue;
      }
      const k = g.life / g.max;
      g.sprite.scale.setScalar(g.size * (1 + (1 - k) * g.grow));
      g.mat.color.setRGB(g.r * k * k, g.g * k * k, g.b * k * k);
    }
  }

  dispose(): void {
    this.glowTex.dispose();
    this.starTex.dispose();
    for (const g of this.glows) g.mat.dispose();
  }
}

/** 0xRRGGBB を、光らせる用の明るい RGB（倍率つき）に分ける */
export function rgbOf(color: number, k = 1): [number, number, number] {
  return [(((color >> 16) & 255) / 255) * k, (((color >> 8) & 255) / 255) * k, ((color & 255) / 255) * k];
}
