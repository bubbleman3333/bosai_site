/**
 * 宇宙の背景: 星雲（1 回だけキューブマップに焼く。金属の映りこみにも使う）、星、太陽、
 * 足もとに広がる惑星、小惑星帯、アリーナを囲む軌道リング。
 */
import * as THREE from 'three';

export const NOISE_GLSL = /* glsl */ `
float hash13(vec3 p){ p = fract(p * 0.1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }
float vnoise(vec3 p){
  vec3 i = floor(p); vec3 f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(hash13(i), hash13(i + vec3(1,0,0)), f.x), mix(hash13(i + vec3(0,1,0)), hash13(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(hash13(i + vec3(0,0,1)), hash13(i + vec3(1,0,1)), f.x), mix(hash13(i + vec3(0,1,1)), hash13(i + vec3(1,1,1)), f.x), f.y), f.z);
}
float fbm(vec3 p){ float a = 0.5; float s = 0.0; for (int i = 0; i < 5; i++) { s += a * vnoise(p); p = p * 2.03 + vec3(1.7, 9.2, 3.1); a *= 0.5; } return s; }
`;

const NEBULA_GLSL = /* glsl */ `
vec3 nebula(vec3 dir, vec3 sun){
  vec3 col = mix(vec3(0.004, 0.006, 0.016), vec3(0.016, 0.008, 0.03), smoothstep(-1.0, 1.0, dir.y));
  float n = fbm(dir * 2.4 + 3.1);
  float n2 = fbm(dir * 4.6 - 7.7);
  vec3 neb = mix(vec3(0.42, 0.08, 0.62), vec3(0.04, 0.42, 0.78), n2);
  col += neb * pow(smoothstep(0.42, 0.86, n), 2.0) * 0.5;
  col += vec3(0.95, 0.36, 0.14) * pow(smoothstep(0.52, 0.92, fbm(dir * 3.1 + 11.0)), 3.0) * 0.22;
  float band = exp(-pow(dot(dir, normalize(vec3(0.3, 0.82, -0.25))) * 3.6, 2.0));
  col += vec3(0.2, 0.26, 0.42) * band * 0.2 * (0.4 + fbm(dir * 7.0));
  float sd = max(dot(dir, sun), 0.0);
  col += vec3(1.0, 0.86, 0.62) * (pow(sd, 60.0) * 0.2 + pow(sd, 8.0) * 0.04);
  return col;
}
`;

export type Sky = {
  group: THREE.Group;
  environment: THREE.Texture;
  sunDir: THREE.Vector3;
  update: (time: number, camera: THREE.Camera) => void;
  dispose: () => void;
};

export function createSky(renderer: THREE.WebGLRenderer, detail: number): Sky {
  const sunDir = new THREE.Vector3(-0.5, 0.45, 0.74).normalize();
  const group = new THREE.Group();
  const disposables: Array<{ dispose: () => void }> = [];

  // ---- 星雲をキューブマップに焼く
  const bakeScene = new THREE.Scene();
  const bakeMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    uniforms: { uSun: { value: sunDir } },
    vertexShader: /* glsl */ `varying vec3 vDir; void main(){ vDir = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir; uniform vec3 uSun;
      ${NOISE_GLSL}
      ${NEBULA_GLSL}
      void main(){
        vec3 d = normalize(vDir);
        vec3 col = nebula(d, uSun);
        // 映りこみ用に、太陽と惑星の照り返しを足す
        col += vec3(1.0, 0.9, 0.7) * pow(max(dot(d, uSun), 0.0), 900.0) * 9.0;
        col += vec3(0.05, 0.12, 0.3) * smoothstep(0.1, -0.9, d.y) * 0.6;
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const bakeMesh = new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), bakeMat);
  bakeScene.add(bakeMesh);
  const cubeRT = new THREE.WebGLCubeRenderTarget(detail >= 2 ? 512 : 256, { type: renderer.extensions.has('EXT_color_buffer_float') || renderer.extensions.has('EXT_color_buffer_half_float') ? THREE.HalfFloatType : THREE.UnsignedByteType, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter });
  const cubeCam = new THREE.CubeCamera(1, 100, cubeRT);
  cubeCam.update(renderer, bakeScene);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envRT = pmrem.fromCubemap(cubeRT.texture);
  pmrem.dispose();
  bakeMesh.geometry.dispose();
  bakeMat.dispose();
  disposables.push(cubeRT, envRT);

  // ---- 空（星雲 + 星 + 太陽）。カメラについてくる球
  const skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthTest: false,
    depthWrite: false,
    uniforms: { uNebula: { value: cubeRT.texture }, uSun: { value: sunDir }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main(){
        vDir = position;
        vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0);
        gl_Position = p.xyww;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vDir; uniform samplerCube uNebula; uniform vec3 uSun; uniform float uTime;
      ${NOISE_GLSL}
      vec3 stars(vec3 d, float scale, float thresh){
        vec3 p = d * scale; vec3 ip = floor(p); vec3 fp = fract(p) - 0.5;
        float h = hash13(ip);
        if (h < thresh) return vec3(0.0);
        vec3 off = vec3(hash13(ip + 3.1), hash13(ip + 7.7), hash13(ip + 13.3)) - 0.5;
        float dist = length(fp - off * 0.6);
        float b = (h - thresh) / (1.0 - thresh);
        float tw = 0.75 + 0.25 * sin(uTime * (1.0 + b * 3.0) + h * 60.0);
        float s = smoothstep(0.09 + 0.07 * b, 0.0, dist) * (0.35 + 1.6 * b * b) * tw;
        vec3 tint = mix(vec3(1.0, 0.82, 0.66), vec3(0.7, 0.84, 1.0), hash13(ip + 21.0));
        return tint * s;
      }
      void main(){
        vec3 d = normalize(vDir);
        float sd = max(dot(d, uSun), 0.0);
        // 焼いたキューブマップには映りこみ用の強い太陽が入っているので、空として見せるときはその分を引く
        vec3 col = textureCube(uNebula, d).rgb - vec3(1.0, 0.9, 0.7) * pow(sd, 900.0) * 9.0;
        col = clamp(col, vec3(0.0), vec3(1.6));
        col += stars(d, 70.0, 0.9) * 1.3 + stars(d, 130.0, 0.92) * 0.8 + stars(d, 240.0, 0.94) * 0.45;
        col += vec3(1.0, 0.92, 0.75) * (smoothstep(0.99975, 0.9999, sd) * 12.0 + pow(sd, 2500.0) * 3.0 + pow(sd, 300.0) * 0.5);
        gl_FragColor = vec4(col, 1.0);
      }`,
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), skyMat);
  sky.frustumCulled = false;
  sky.renderOrder = -1000;
  group.add(sky);
  disposables.push(sky.geometry, skyMat);

  // ---- 惑星と大気
  const planetPos = new THREE.Vector3(60, -1500, -900);
  const planetR = 1420;
  const planetMat = new THREE.ShaderMaterial({
    uniforms: { uSun: { value: sunDir }, uTime: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vObj; varying vec3 vW;
      void main(){
        vObj = normalize(position);
        vN = normalize(mat3(modelMatrix) * normal);
        vec4 w = modelMatrix * vec4(position, 1.0);
        vW = w.xyz;
        gl_Position = projectionMatrix * viewMatrix * w;
      }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN; varying vec3 vObj; varying vec3 vW; uniform vec3 uSun; uniform float uTime;
      ${NOISE_GLSL}
      void main(){
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vW);
        float light = dot(n, uSun);
        vec3 p = normalize(vObj);
        float a = uTime * 0.006; float c = cos(a); float s = sin(a);
        p.xz = mat2(c, -s, s, c) * p.xz;
        float cont = fbm(p * 2.6 + 4.0);
        float land = smoothstep(0.5, 0.55, cont);
        vec3 ocean = mix(vec3(0.008, 0.04, 0.14), vec3(0.015, 0.13, 0.3), fbm(p * 7.0));
        vec3 landc = mix(vec3(0.06, 0.15, 0.07), vec3(0.3, 0.23, 0.13), fbm(p * 11.0 + 4.0));
        landc = mix(landc, vec3(0.82), smoothstep(0.78, 0.86, abs(p.y) + 0.08 * fbm(p * 9.0)));
        vec3 col = mix(ocean, landc, land);
        float clouds = smoothstep(0.5, 0.74, fbm(p * 5.0 + vec3(uTime * 0.003, 0.0, 0.0)));
        col = mix(col, vec3(0.96), clouds * 0.82);
        float day = smoothstep(-0.12, 0.28, light);
        vec3 lit = col * (0.02 + 1.3 * max(light, 0.0));
        // 海のきらめき
        vec3 h = normalize(uSun + v);
        lit += vec3(1.0, 0.9, 0.7) * pow(max(dot(n, h), 0.0), 90.0) * (1.0 - land) * (1.0 - clouds) * 0.9;
        // 夜の側の街あかり
        float city = smoothstep(0.6, 0.68, fbm(p * 46.0)) * land * (1.0 - clouds);
        lit += vec3(1.0, 0.68, 0.32) * city * (1.0 - day) * 0.75;
        float rim = pow(1.0 - max(dot(n, v), 0.0), 2.6);
        lit += vec3(0.22, 0.5, 1.0) * rim * (0.12 + 1.1 * day);
        gl_FragColor = vec4(lit, 1.0);
      }`,
  });
  const planet = new THREE.Mesh(new THREE.SphereGeometry(planetR, 96, 64), planetMat);
  planet.position.copy(planetPos);
  planet.rotation.z = 0.4;
  group.add(planet);
  const atmoMat = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uSun: { value: sunDir } },
    vertexShader: /* glsl */ `
      varying vec3 vN; varying vec3 vW;
      void main(){ vN = normalize(mat3(modelMatrix) * normal); vec4 w = modelMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      varying vec3 vN; varying vec3 vW; uniform vec3 uSun;
      void main(){
        vec3 n = normalize(vN);
        vec3 v = normalize(cameraPosition - vW);
        float g = pow(clamp(-dot(n, v) / 0.28, 0.0, 1.0), 2.4);
        float day = smoothstep(-0.35, 0.35, dot(n, uSun));
        gl_FragColor = vec4(vec3(0.25, 0.55, 1.0) * g * (0.08 + day) * 1.4, 1.0);
      }`,
  });
  const atmo = new THREE.Mesh(new THREE.SphereGeometry(planetR * 1.04, 96, 64), atmoMat);
  atmo.position.copy(planetPos);
  group.add(atmo);
  disposables.push(planet.geometry, planetMat, atmo.geometry, atmoMat);

  // ---- 小惑星帯
  const rnd = (() => {
    let s = 1234567;
    return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  })();
  const rockGeo = new THREE.IcosahedronGeometry(1, 1);
  const pos = rockGeo.getAttribute('position');
  for (let i = 0; i < pos.count; i++) {
    const k = 0.8 + Math.sin(pos.getX(i) * 5.1 + pos.getY(i) * 3.3) * 0.12 + Math.cos(pos.getZ(i) * 4.7) * 0.1;
    pos.setXYZ(i, pos.getX(i) * k, pos.getY(i) * k, pos.getZ(i) * k);
  }
  rockGeo.computeVertexNormals();
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x5c5560, roughness: 0.95, metalness: 0.1, flatShading: true });
  const count = detail >= 2 ? 260 : 120;
  const rocks = new THREE.InstancedMesh(rockGeo, rockMat, count);
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e = new THREE.Euler();
  const sc = new THREE.Vector3();
  const pp = new THREE.Vector3();
  for (let i = 0; i < count; i++) {
    const a = rnd() * Math.PI * 2;
    const r = 130 + rnd() * 260;
    pp.set(Math.cos(a) * r, -50 + rnd() * 130 + Math.sin(a * 2) * 25, Math.sin(a) * r);
    e.set(rnd() * 6, rnd() * 6, rnd() * 6);
    q.setFromEuler(e);
    const s = 1.2 + Math.pow(rnd(), 3) * 9;
    sc.set(s * (0.7 + rnd() * 0.6), s * (0.7 + rnd() * 0.6), s * (0.7 + rnd() * 0.6));
    m.compose(pp, q, sc);
    rocks.setMatrixAt(i, m);
  }
  rocks.frustumCulled = false;
  const belt = new THREE.Group();
  belt.add(rocks);
  group.add(belt);
  disposables.push(rockGeo, rockMat);

  // ---- 軌道リング（アリーナを囲む構造物）
  const ringMat = new THREE.MeshStandardMaterial({ color: 0x2a3140, roughness: 0.45, metalness: 0.85 });
  const lampMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.6, 2.4), toneMapped: false });
  const lampMat2 = new THREE.MeshBasicMaterial({ color: new THREE.Color(2.6, 0.5, 1.4), toneMapped: false });
  const rings: THREE.Group[] = [];
  const mkRing = (radius: number, tube: number, tilt: number, lamps: number, lm: THREE.Material) => {
    const g = new THREE.Group();
    const torus = new THREE.Mesh(new THREE.TorusGeometry(radius, tube, 6, 72), ringMat);
    torus.rotation.x = Math.PI / 2;
    g.add(torus);
    const lampGeo = new THREE.BoxGeometry(tube * 0.5, tube * 0.3, tube * 2.4);
    const lm2 = new THREE.InstancedMesh(lampGeo, lm, lamps);
    for (let i = 0; i < lamps; i++) {
      const a = (i / lamps) * Math.PI * 2;
      pp.set(Math.cos(a) * (radius - tube * 0.95), 0, Math.sin(a) * (radius - tube * 0.95));
      e.set(0, -a, 0);
      q.setFromEuler(e);
      sc.set(1, 1, 1);
      m.compose(pp, q, sc);
      lm2.setMatrixAt(i, m);
    }
    g.add(lm2);
    g.rotation.z = tilt;
    disposables.push(torus.geometry, lampGeo);
    group.add(g);
    rings.push(g);
    return g;
  };
  mkRing(58, 1.1, 0, 40, lampMat);
  mkRing(86, 1.6, 0.32, 28, lampMat2);
  disposables.push(ringMat, lampMat, lampMat2);

  return {
    group,
    environment: envRT.texture,
    sunDir,
    update(time, camera) {
      sky.position.copy(camera.position);
      skyMat.uniforms.uTime.value = time;
      planetMat.uniforms.uTime.value = time;
      belt.rotation.y = time * 0.004;
      rings[0].rotation.y = time * 0.02;
      rings[1].rotation.y = -time * 0.012;
    },
    dispose() {
      for (const d of disposables) d.dispose();
    },
  };
}
