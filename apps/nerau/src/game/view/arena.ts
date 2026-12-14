/** アリーナ（床・台座・炉心・柱・高台・遮蔽・障壁・ジャンプ台）と照明。当たり判定と同じ箱のデータから作る。 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { Box, Level } from '../sim/level.ts';
import { panelSet } from './textures.ts';

export type Arena = {
  group: THREE.Group;
  sun: THREE.DirectionalLight;
  /** time: 経過秒、beat: 音楽の拍に合わせた 0〜1、energy: 戦いの激しさ 0〜1 */
  update: (time: number, beat: number, energy: number, player: THREE.Vector3, hue: number) => void;
  setShadows: (on: boolean, size: number) => void;
  dispose: () => void;
};

/** 箱のジオメトリ。UV は実寸（tile メートルで 1 周）にそろえる */
function boxGeo(b: Box, tile: number): THREE.BufferGeometry {
  const sx = b.max.x - b.min.x;
  const sy = b.max.y - b.min.y;
  const sz = b.max.z - b.min.z;
  const g = new THREE.BoxGeometry(sx, sy, sz);
  g.translate((b.min.x + b.max.x) / 2, (b.min.y + b.max.y) / 2, (b.min.z + b.max.z) / 2);
  const pos = g.getAttribute('position');
  const nor = g.getAttribute('normal');
  const uv = g.getAttribute('uv');
  for (let i = 0; i < pos.count; i++) {
    const nx = Math.abs(nor.getX(i));
    const ny = Math.abs(nor.getY(i));
    if (nx > 0.5) uv.setXY(i, pos.getZ(i) / tile, pos.getY(i) / tile);
    else if (ny > 0.5) uv.setXY(i, pos.getX(i) / tile, pos.getZ(i) / tile);
    else uv.setXY(i, pos.getX(i) / tile, pos.getY(i) / tile);
  }
  return g;
}

/** 箱の上のふちに沿った細い光の帯 */
function edgeStrips(b: Box, w = 0.07, h = 0.05, drop = 0): THREE.BufferGeometry[] {
  const y = b.max.y - drop;
  const out: THREE.BufferGeometry[] = [];
  const add = (x0: number, x1: number, z0: number, z1: number) => {
    const g = new THREE.BoxGeometry(Math.abs(x1 - x0), h, Math.abs(z1 - z0));
    g.translate((x0 + x1) / 2, y + h / 2 - 0.02, (z0 + z1) / 2);
    out.push(g);
  };
  add(b.min.x, b.max.x, b.min.z - w / 2, b.min.z + w / 2);
  add(b.min.x, b.max.x, b.max.z - w / 2, b.max.z + w / 2);
  add(b.min.x - w / 2, b.min.x + w / 2, b.min.z, b.max.z);
  add(b.max.x - w / 2, b.max.x + w / 2, b.min.z, b.max.z);
  return out;
}

const hdr = (r: number, g: number, b: number) => new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), toneMapped: false });

export function createArena(level: Level, sunDir: THREE.Vector3, maxAniso: number): Arena {
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];
  const H = level.half;
  const track = <T extends { dispose: () => void }>(x: T): T => {
    disposables.push(x);
    return x;
  };
  const texSet = (o: Parameters<typeof panelSet>[0], repeat?: number) => {
    const s = panelSet(o);
    for (const t of [s.map, s.normalMap, s.roughnessMap]) {
      t.anisotropy = maxAniso;
      if (repeat) t.repeat.set(repeat, repeat);
      track(t);
    }
    return s;
  };

  // ---- 床
  const floorTex = texSet({ seed: 11, cells: 2, base: [44, 52, 70], vary: 0.3, accent: 'rgba(80,220,255,0.9)' }, (H * 2 + 8) / 4);
  const floorMat = track(new THREE.MeshStandardMaterial({ ...floorTex, color: 0xb4bccc, metalness: 0.5, roughness: 1.0, envMapIntensity: 1.0, normalScale: new THREE.Vector2(0.9, 0.9) }));
  const floor = new THREE.Mesh(track(new THREE.PlaneGeometry(H * 2 + 8, H * 2 + 8)), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // 床の光るグリッド（音楽の拍で、中心から外へ光が走る）
  const gridMat = track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uBeat: { value: 0 }, uEnergy: { value: 0 }, uColor: { value: new THREE.Color(0.1, 0.75, 1.0) }, uHalf: { value: H } },
      vertexShader: /* glsl */ `varying vec2 vP; void main(){ vP = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vP; uniform float uTime; uniform float uBeat; uniform float uEnergy; uniform vec3 uColor; uniform float uHalf;
        float grid(vec2 p, float cell, float w){
          vec2 g = abs(fract(p / cell - 0.5) - 0.5) * cell;
          float d = min(g.x, g.y);
          float aa = max(fwidth(d), 0.0001);
          float ww = max(w, aa);
          return smoothstep(ww, 0.0, d) * (w / ww);
        }
        void main(){
          float r = length(vP);
          float g1 = grid(vP, 4.0, 0.04);
          float g2 = grid(vP, 1.0, 0.012) * 0.22;
          float wave = fract(r * 0.05 - uTime * 0.32);
          float pulse = pow(1.0 - wave, 7.0);
          float beat = uBeat * exp(-r * 0.035);
          float edge = smoothstep(uHalf, uHalf - 6.0, max(abs(vP.x), abs(vP.y)));
          float a = (g1 + g2) * (0.16 + 0.75 * pulse * (0.4 + uEnergy) + 1.5 * beat) * edge;
          gl_FragColor = vec4(uColor * a * 1.6, 1.0);
        }`,
    }),
  );
  const grid = new THREE.Mesh(track(new THREE.PlaneGeometry(H * 2, H * 2)), gridMat);
  grid.rotation.x = -Math.PI / 2;
  grid.position.y = 0.012;
  grid.renderOrder = 1;
  group.add(grid);

  // ---- 箱（種類ごとにまとめて 1 メッシュ）
  const wallTex = texSet({ seed: 23, cells: 2, base: [58, 64, 80], vary: 0.34, accent: 'rgba(255,170,60,0.9)' });
  const deckTex = texSet({ seed: 37, cells: 2, base: [52, 60, 78], vary: 0.28, hazard: true });
  const darkTex = texSet({ seed: 51, cells: 3, base: [34, 38, 50], vary: 0.4 });
  const wallMat = track(new THREE.MeshStandardMaterial({ ...wallTex, color: 0xc0c6d4, metalness: 0.78, roughness: 0.7, envMapIntensity: 1.2 }));
  const deckMat = track(new THREE.MeshStandardMaterial({ ...deckTex, color: 0xb8c0d0, metalness: 0.7, roughness: 0.78, envMapIntensity: 1.1 }));
  const darkMat = track(new THREE.MeshStandardMaterial({ ...darkTex, color: 0xa0a8b8, metalness: 0.85, roughness: 0.62, envMapIntensity: 1.3 }));
  const groups: Record<string, THREE.BufferGeometry[]> = { wall: [], deck: [], dark: [] };
  const cyan: THREE.BufferGeometry[] = [];
  const orange: THREE.BufferGeometry[] = [];
  const magenta: THREE.BufferGeometry[] = [];
  for (const b of level.boxes) {
    if (b.kind === 'bound' || b.kind === 'core') continue;
    if (b.kind === 'pillar') {
      groups.wall.push(boxGeo(b, 3));
      // 柱の四隅の縦の光
      for (const [x, z] of [
        [b.min.x, b.min.z],
        [b.max.x, b.min.z],
        [b.min.x, b.max.z],
        [b.max.x, b.max.z],
      ]) {
        const g = new THREE.BoxGeometry(0.09, b.max.y - 0.6, 0.09);
        g.translate(x, (b.max.y - 0.6) / 2 + 0.3, z);
        magenta.push(g);
      }
      const cap = new THREE.BoxGeometry(b.max.x - b.min.x + 0.5, 0.25, b.max.z - b.min.z + 0.5);
      cap.translate((b.min.x + b.max.x) / 2, b.max.y + 0.12, (b.min.z + b.max.z) / 2);
      groups.dark.push(cap);
      magenta.push(...edgeStrips({ min: { x: b.min.x - 0.25, y: 0, z: b.min.z - 0.25 }, max: { x: b.max.x + 0.25, y: b.max.y + 0.25, z: b.max.z + 0.25 }, kind: 'pillar' }, 0.08, 0.06));
    } else if (b.kind === 'platform') {
      groups.deck.push(boxGeo(b, 4));
      cyan.push(...edgeStrips(b, 0.08, 0.05));
    } else if (b.kind === 'step') {
      groups.deck.push(boxGeo(b, 4));
    } else if (b.kind === 'dais') {
      groups.dark.push(boxGeo(b, 4));
      cyan.push(...edgeStrips(b, 0.08, 0.05));
    } else if (b.kind === 'cover') {
      groups.wall.push(boxGeo(b, 2.5));
      orange.push(...edgeStrips(b, 0.07, 0.05));
    }
  }
  // 外周のふち（障壁の外側）と四隅の塔
  for (let k = 0; k < 4; k++) {
    const horiz = k % 2 === 0;
    const s = k < 2 ? -1 : 1;
    const rim: Box = horiz
      ? { min: { x: -H - 4, y: -3, z: s < 0 ? -H - 4 : H }, max: { x: H + 4, y: 0.35, z: s < 0 ? -H : H + 4 }, kind: 'bound' }
      : { min: { x: s < 0 ? -H - 4 : H, y: -3, z: -H }, max: { x: s < 0 ? -H : H + 4, y: 0.35, z: H }, kind: 'bound' };
    groups.dark.push(boxGeo(rim, 4));
  }
  const beacons: THREE.Mesh[] = [];
  const beaconGeo = track(new THREE.SphereGeometry(0.45, 12, 8));
  for (const [x, z] of [
    [-H - 2, -H - 2],
    [H + 2, -H - 2],
    [-H - 2, H + 2],
    [H + 2, H + 2],
  ]) {
    groups.wall.push(boxGeo({ min: { x: x - 1.5, y: 0, z: z - 1.5 }, max: { x: x + 1.5, y: 15, z: z + 1.5 }, kind: 'pillar' }, 3));
    groups.dark.push(boxGeo({ min: { x: x - 0.25, y: 15, z: z - 0.25 }, max: { x: x + 0.25, y: 22, z: z + 0.25 }, kind: 'pillar' }, 3));
    const beacon = new THREE.Mesh(beaconGeo, hdr(3, 0.4, 0.3));
    track(beacon.material as THREE.Material);
    beacon.position.set(x, 22.4, z);
    group.add(beacon);
    beacons.push(beacon);
    cyan.push(...edgeStrips({ min: { x: x - 1.5, y: 0, z: z - 1.5 }, max: { x: x + 1.5, y: 15, z: z + 1.5 }, kind: 'pillar' }, 0.1, 0.08));
  }
  const addMerged = (list: THREE.BufferGeometry[], mat: THREE.Material, shadow: boolean) => {
    if (!list.length) return;
    const g = track(mergeGeometries(list));
    for (const x of list) x.dispose();
    const m = new THREE.Mesh(g, mat);
    m.castShadow = shadow;
    m.receiveShadow = shadow;
    group.add(m);
  };
  addMerged(groups.wall, wallMat, true);
  addMerged(groups.deck, deckMat, true);
  addMerged(groups.dark, darkMat, true);
  const cyanMat = track(hdr(0.25, 1.9, 2.8));
  const orangeMat = track(hdr(3.0, 1.2, 0.25));
  const magentaMat = track(hdr(2.6, 0.45, 1.9));
  addMerged(cyan, cyanMat, false);
  addMerged(orange, orangeMat, false);
  addMerged(magenta, magentaMat, false);

  // ---- 炉心
  const core = new THREE.Group();
  const coreMat = track(
    new THREE.ShaderMaterial({
      uniforms: { uTime: { value: 0 }, uBeat: { value: 0 }, uHot: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform float uTime; uniform float uBeat; uniform float uHot;
        void main(){
          float swirl = sin(vUv.x * 12.566 + vUv.y * 9.0 - uTime * 2.0);
          float bands = 0.5 + 0.5 * sin(vUv.y * 46.0 - uTime * 7.0 + swirl * 1.6);
          vec3 cold = mix(vec3(0.05, 0.6, 1.0), vec3(0.75, 0.95, 1.0), bands * bands);
          vec3 hot = mix(vec3(1.0, 0.25, 0.1), vec3(1.0, 0.85, 0.6), bands * bands);
          vec3 col = mix(cold, hot, uHot) * (1.1 + 1.6 * uBeat + 0.6 * bands);
          gl_FragColor = vec4(col, 1.0);
        }`,
    }),
  );
  const column = new THREE.Mesh(track(new THREE.CylinderGeometry(1.05, 1.05, 8.6, 28, 1, true)), coreMat);
  column.position.y = 4.7;
  core.add(column);
  const cageGeos: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const g = new THREE.BoxGeometry(0.22, 9, 0.34);
    g.rotateY(-a);
    g.translate(Math.cos(a) * 1.5, 4.5, Math.sin(a) * 1.5);
    cageGeos.push(g);
  }
  for (const y of [0.35, 3.1, 6.1, 9.0]) {
    const g = new THREE.CylinderGeometry(1.72, 1.72, y === 0.35 || y === 9.0 ? 0.7 : 0.3, 8);
    g.rotateY(Math.PI / 8);
    g.translate(0, y, 0);
    cageGeos.push(g);
  }
  const cage = new THREE.Mesh(track(mergeGeometries(cageGeos.map((g) => (g.index ? g.toNonIndexed() : g)))), darkMat);
  for (const g of cageGeos) g.dispose();
  cage.castShadow = true;
  cage.receiveShadow = true;
  core.add(cage);
  // 空へ伸びる光の柱
  const beamMat = track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uBeat: { value: 0 }, uHot: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform float uTime; uniform float uBeat; uniform float uHot;
        void main(){
          float fade = pow(1.0 - vUv.y, 1.6);
          float flow = 0.75 + 0.25 * sin(vUv.y * 60.0 - uTime * 9.0);
          vec3 col = mix(vec3(0.15, 0.7, 1.0), vec3(1.0, 0.35, 0.15), uHot);
          gl_FragColor = vec4(col * fade * flow * (0.5 + 0.9 * uBeat), 1.0);
        }`,
    }),
  );
  const skyBeam = new THREE.Mesh(track(new THREE.CylinderGeometry(0.2, 0.75, 240, 14, 1, true)), beamMat);
  skyBeam.position.y = 9.3 + 120;
  core.add(skyBeam);
  const coreLight = new THREE.PointLight(0x55ccff, 260, 46, 2);
  coreLight.position.set(0, 5, 0);
  core.add(coreLight);
  // 炉心のまわりを回る輪
  const haloMat = track(hdr(0.3, 1.6, 2.6));
  const halos: THREE.Mesh[] = [];
  const haloGeo = track(new THREE.TorusGeometry(2.5, 0.045, 6, 48));
  for (let i = 0; i < 3; i++) {
    const h = new THREE.Mesh(haloGeo, haloMat);
    h.position.y = 3 + i * 2.2;
    h.rotation.x = Math.PI / 2;
    core.add(h);
    halos.push(h);
  }
  group.add(core);

  // ---- ジャンプ台
  const padMat = track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform float uTime;
        void main(){
          vec2 p = vUv * 2.0 - 1.0;
          float r = length(p);
          float rings = smoothstep(0.16, 0.0, abs(fract(r * 2.5 + uTime * 1.3) - 0.5) - 0.1);
          float rim = smoothstep(0.06, 0.0, abs(r - 0.93));
          float a = (rings * 0.55 * (1.0 - r) + rim) * step(r, 1.0);
          gl_FragColor = vec4(vec3(0.35, 1.0, 0.45) * a * 2.2, 1.0);
        }`,
    }),
  );
  const padBaseGeo = track(new THREE.CylinderGeometry(1.5, 1.65, 0.12, 24));
  const padTopGeo = track(new THREE.CircleGeometry(1.5, 32));
  const columnGeo = track(new THREE.CylinderGeometry(1.35, 1.35, 3.2, 20, 1, true));
  const columnMat = track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 } },
      vertexShader: /* glsl */ `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: /* glsl */ `
        varying vec2 vUv; uniform float uTime;
        void main(){
          float streak = pow(0.5 + 0.5 * sin(vUv.x * 80.0), 8.0) * (0.5 + 0.5 * sin(vUv.y * 9.0 - uTime * 7.0 + vUv.x * 40.0));
          float a = (1.0 - vUv.y) * (0.08 + 0.4 * streak);
          gl_FragColor = vec4(vec3(0.35, 1.0, 0.45) * a, 1.0);
        }`,
    }),
  );
  for (const pad of level.pads) {
    const base = new THREE.Mesh(padBaseGeo, darkMat);
    base.position.set(pad.x, 0.06, pad.z);
    base.receiveShadow = true;
    group.add(base);
    const top = new THREE.Mesh(padTopGeo, padMat);
    top.rotation.x = -Math.PI / 2;
    top.position.set(pad.x, 0.135, pad.z);
    top.renderOrder = 2;
    group.add(top);
    const col = new THREE.Mesh(columnGeo, columnMat);
    col.position.set(pad.x, 1.7, pad.z);
    group.add(col);
  }

  // ---- 敵が出てくる場所の印
  const spawnGeo = track(new THREE.RingGeometry(1.25, 1.4, 40));
  const spawnMat = track(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.2, 0.35, 0.2), toneMapped: false, transparent: true, opacity: 0.5, depthWrite: false, blending: THREE.AdditiveBlending }));
  for (const s of level.groundSpawns) {
    const m = new THREE.Mesh(spawnGeo, spawnMat);
    m.rotation.x = -Math.PI / 2;
    m.position.set(s.x, 0.02, s.z);
    m.renderOrder = 2;
    group.add(m);
  }

  // ---- 外周のエネルギー障壁（近づくと六角の模様が浮かぶ）
  const barrierMat = track(
    new THREE.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending,
      uniforms: { uTime: { value: 0 }, uPlayer: { value: new THREE.Vector3() } },
      vertexShader: /* glsl */ `varying vec3 vW; varying vec2 vUv; void main(){ vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
      fragmentShader: /* glsl */ `
        varying vec3 vW; varying vec2 vUv; uniform float uTime; uniform vec3 uPlayer;
        float hex(vec2 p){
          p.x *= 1.1547; p.y += mod(floor(p.x), 2.0) * 0.5;
          p = abs(fract(p) - 0.5);
          return abs(max(p.x * 1.5 + p.y, p.y * 2.0) - 1.0);
        }
        void main(){
          vec2 uv = vec2(vUv.x * 72.0, vW.y) * 0.9;
          float h = smoothstep(0.1, 0.0, hex(uv));
          float near = smoothstep(18.0, 2.0, distance(vW, uPlayer));
          float low = 1.0 - smoothstep(0.0, 13.0, vW.y);
          float scan = 0.6 + 0.4 * sin(vW.y * 2.4 - uTime * 2.2);
          float a = h * (0.05 * low + near * 0.75) * scan + near * 0.05 + 0.02 * low;
          gl_FragColor = vec4(vec3(0.2, 0.7, 1.0) * a, 1.0);
        }`,
    }),
  );
  const barrierGeo = track(new THREE.PlaneGeometry(H * 2, 15));
  for (let k = 0; k < 4; k++) {
    const m = new THREE.Mesh(barrierGeo, barrierMat);
    m.position.set(k === 1 ? H : k === 3 ? -H : 0, 7.5, k === 0 ? -H : k === 2 ? H : 0);
    m.rotation.y = (k * Math.PI) / 2;
    m.renderOrder = 3;
    group.add(m);
  }

  // ---- 照明
  const hemi = new THREE.HemisphereLight(0x8fb6ff, 0x24182e, 0.75);
  group.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0dc, 1.9);
  sun.position.copy(sunDir).multiplyScalar(120);
  sun.target.position.set(0, 0, 0);
  sun.shadow.camera.left = -46;
  sun.shadow.camera.right = 46;
  sun.shadow.camera.top = 46;
  sun.shadow.camera.bottom = -46;
  sun.shadow.camera.near = 20;
  sun.shadow.camera.far = 260;
  sun.shadow.bias = -0.0006;
  sun.shadow.normalBias = 0.04;
  group.add(sun, sun.target);
  // 太陽の反対側からの弱い青い光（逆光でも敵の形が見えるように）
  const fill = new THREE.DirectionalLight(0x6f9cff, 0.85);
  fill.position.set(-sunDir.x * 50, 30, -sunDir.z * 50);
  group.add(fill);
  const accentLights: THREE.PointLight[] = [];
  for (const b of level.boxes) {
    if (b.kind !== 'pillar') continue;
    const l = new THREE.PointLight(0xff4fd8, 90, 30, 2);
    l.position.set((b.min.x + b.max.x) / 2, b.max.y + 1.2, (b.min.z + b.max.z) / 2);
    group.add(l);
    accentLights.push(l);
  }

  const coldCol = new THREE.Color(0.1, 0.75, 1.0);
  const hotCol = new THREE.Color(1.0, 0.3, 0.12);
  const tmpCol = new THREE.Color();
  return {
    group,
    sun,
    update(time, beat, energy, player, hue) {
      gridMat.uniforms.uTime.value = time;
      gridMat.uniforms.uBeat.value = beat;
      gridMat.uniforms.uEnergy.value = energy;
      tmpCol.copy(coldCol).lerp(hotCol, hue);
      (gridMat.uniforms.uColor.value as THREE.Color).copy(tmpCol);
      coreMat.uniforms.uTime.value = time;
      coreMat.uniforms.uBeat.value = beat;
      coreMat.uniforms.uHot.value = hue;
      beamMat.uniforms.uTime.value = time;
      beamMat.uniforms.uBeat.value = beat;
      beamMat.uniforms.uHot.value = hue;
      padMat.uniforms.uTime.value = time;
      columnMat.uniforms.uTime.value = time;
      barrierMat.uniforms.uTime.value = time;
      (barrierMat.uniforms.uPlayer.value as THREE.Vector3).copy(player);
      coreLight.intensity = 200 + 260 * beat;
      coreLight.color.setRGB(0.33 + 0.67 * hue, 0.8 - 0.5 * hue, 1 - 0.8 * hue);
      for (let i = 0; i < halos.length; i++) {
        const h = halos[i];
        h.rotation.z = time * (0.5 + i * 0.2) * (i % 2 ? -1 : 1);
        h.rotation.x = Math.PI / 2 + Math.sin(time * 0.6 + i * 2) * 0.22;
        h.scale.setScalar(1 + 0.08 * beat);
      }
      const blink = Math.sin(time * 2.2) > 0.6 ? 1 : 0.12;
      for (const b of beacons) b.scale.setScalar(0.6 + 0.4 * blink);
    },
    setShadows(on, size) {
      sun.castShadow = on;
      if (on && sun.shadow.mapSize.x !== size) {
        sun.shadow.mapSize.set(size, size);
        sun.shadow.map?.dispose();
        sun.shadow.map = null;
      }
      for (const l of accentLights) l.intensity = on ? 90 : 60;
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
