/** 画像ファイルを使わず、キャンバスに描いて作るテクスチャ（金属パネル・光の粒・光線）。 */
import * as THREE from 'three';

function makeCanvas(w: number, h = w): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return [c, c.getContext('2d')!];
}

function prng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export type PanelSet = { map: THREE.CanvasTexture; normalMap: THREE.CanvasTexture; roughnessMap: THREE.CanvasTexture };

export type PanelOptions = {
  seed: number;
  size?: number;
  /** 1 辺に並べる大きなパネルの数 */
  cells: number;
  base: [number, number, number];
  /** 明るさのばらつき */
  vary: number;
  accent?: string;
  /** 警告の縞を入れる */
  hazard?: boolean;
};

/**
 * 金属パネルの色・法線・粗さの 3 枚組。高さの絵（継ぎ目は低く、ボルトは高く）から法線を計算するので、
 * 光が当たると継ぎ目やボルトが立体に見える。
 */
export function panelSet(o: PanelOptions): PanelSet {
  const size = o.size ?? 512;
  const rnd = prng(o.seed);
  const [cc, c] = makeCanvas(size);
  const [, h] = makeCanvas(size);
  const [rc, r] = makeCanvas(size);
  const col = (k: number) => `rgb(${Math.round(o.base[0] * k)},${Math.round(o.base[1] * k)},${Math.round(o.base[2] * k)})`;
  c.fillStyle = col(1);
  c.fillRect(0, 0, size, size);
  h.fillStyle = '#808080';
  h.fillRect(0, 0, size, size);
  r.fillStyle = '#8a8a8a';
  r.fillRect(0, 0, size, size);

  const cell = size / o.cells;
  const plates: Array<[number, number, number, number]> = [];
  for (let j = 0; j < o.cells; j++) {
    for (let i = 0; i < o.cells; i++) {
      const x = i * cell;
      const y = j * cell;
      const m = rnd();
      if (m < 0.3) {
        plates.push([x, y, cell / 2, cell], [x + cell / 2, y, cell / 2, cell]);
      } else if (m < 0.55) {
        plates.push([x, y, cell, cell / 2], [x, y + cell / 2, cell, cell / 2]);
      } else if (m < 0.7) {
        plates.push([x, y, cell / 2, cell / 2], [x + cell / 2, y, cell / 2, cell / 2], [x, y + cell / 2, cell, cell / 2]);
      } else plates.push([x, y, cell, cell]);
    }
  }
  const gap = Math.max(2, size / 170);
  for (const [x, y, w, hh] of plates) {
    const k = 1 - o.vary / 2 + rnd() * o.vary;
    c.fillStyle = col(k);
    c.fillRect(x + gap, y + gap, w - gap * 2, hh - gap * 2);
    // 面の高さは少しずつ違う。ふちは斜めに落とす
    const lv = 150 + Math.round(rnd() * 50);
    for (let b = 0; b < 4; b++) {
      const v = Math.round(60 + ((lv - 60) * (b + 1)) / 4);
      h.fillStyle = `rgb(${v},${v},${v})`;
      h.fillRect(x + gap + b, y + gap + b, w - (gap + b) * 2, hh - (gap + b) * 2);
    }
    const rv = 95 + Math.round(rnd() * 70);
    r.fillStyle = `rgb(${rv},${rv},${rv})`;
    r.fillRect(x + gap, y + gap, w - gap * 2, hh - gap * 2);
    // ふちの明るい線
    c.strokeStyle = 'rgba(255,255,255,0.07)';
    c.lineWidth = 1;
    c.strokeRect(x + gap + 1.5, y + gap + 1.5, w - gap * 2 - 3, hh - gap * 2 - 3);
    // ボルト
    const bolt = Math.max(2, size / 150);
    for (const [bx, by] of [
      [x + gap * 3.5, y + gap * 3.5],
      [x + w - gap * 3.5, y + gap * 3.5],
      [x + gap * 3.5, y + hh - gap * 3.5],
      [x + w - gap * 3.5, y + hh - gap * 3.5],
    ]) {
      c.fillStyle = col(k * 0.55);
      c.beginPath();
      c.arc(bx, by, bolt, 0, Math.PI * 2);
      c.fill();
      h.fillStyle = '#f0f0f0';
      h.beginPath();
      h.arc(bx, by, bolt, 0, Math.PI * 2);
      h.fill();
    }
    // 通気口のような細い溝
    if (rnd() < 0.22 && w >= cell && hh >= cell / 2) {
      const n = 5;
      for (let q = 0; q < n; q++) {
        const gx = x + w * 0.2;
        const gy = y + hh * 0.3 + (q * hh * 0.4) / n;
        c.fillStyle = 'rgba(0,0,0,0.55)';
        c.fillRect(gx, gy, w * 0.6, Math.max(2, size / 220));
        h.fillStyle = '#303030';
        h.fillRect(gx, gy, w * 0.6, Math.max(2, size / 220));
      }
    }
    if (o.accent && rnd() < 0.12) {
      c.fillStyle = o.accent;
      c.globalAlpha = 0.5;
      c.fillRect(x + gap * 2.5, y + hh - gap * 5.5, w * 0.3, gap * 1.4);
      c.globalAlpha = 1;
    }
  }
  if (o.hazard) {
    const band = size / 16;
    c.save();
    c.beginPath();
    c.rect(0, 0, size, band);
    c.clip();
    for (let x = -size; x < size * 2; x += band * 1.6) {
      c.fillStyle = 'rgba(255,190,40,0.85)';
      c.beginPath();
      c.moveTo(x, 0);
      c.lineTo(x + band * 0.8, 0);
      c.lineTo(x + band * 0.8 - band, band);
      c.lineTo(x - band, band);
      c.fill();
    }
    c.restore();
  }
  // こすれ・汚れ
  for (let i = 0; i < 260; i++) {
    const x = rnd() * size;
    const y = rnd() * size;
    const l = 4 + rnd() * 34;
    const a = rnd() * Math.PI;
    c.strokeStyle = rnd() < 0.5 ? 'rgba(255,255,255,0.035)' : 'rgba(0,0,0,0.09)';
    c.lineWidth = 0.6 + rnd() * 1.2;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    c.stroke();
    r.strokeStyle = 'rgba(210,210,210,0.25)';
    r.lineWidth = 1;
    r.beginPath();
    r.moveTo(x, y);
    r.lineTo(x + Math.cos(a) * l, y + Math.sin(a) * l);
    r.stroke();
  }
  const img = c.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (rnd() - 0.5) * 10;
    img.data[i] += n;
    img.data[i + 1] += n;
    img.data[i + 2] += n;
  }
  c.putImageData(img, 0, 0);

  // 高さ → 法線
  const hd = h.getImageData(0, 0, size, size).data;
  const [nc, n] = makeCanvas(size);
  const out = n.createImageData(size, size);
  const at = (x: number, y: number) => hd[(((y + size) % size) * size + ((x + size) % size)) * 4] / 255;
  const strength = 2.2;
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (at(x + 1, y) - at(x - 1, y)) * strength;
      const dy = (at(x, y + 1) - at(x, y - 1)) * strength;
      const l = Math.hypot(dx, dy, 1);
      const i = (y * size + x) * 4;
      out.data[i] = (-dx / l) * 127 + 128;
      out.data[i + 1] = (dy / l) * 127 + 128;
      out.data[i + 2] = (1 / l) * 127 + 128;
      out.data[i + 3] = 255;
    }
  }
  n.putImageData(out, 0, 0);

  const wrap = (t: THREE.CanvasTexture, srgb: boolean) => {
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.anisotropy = 8;
    return t;
  };
  return { map: wrap(new THREE.CanvasTexture(cc), true), normalMap: wrap(new THREE.CanvasTexture(nc), false), roughnessMap: wrap(new THREE.CanvasTexture(rc), false) };
}

/** 中心が明るい丸（火花・光の玉・レンズの光） */
export function glowTexture(size = 128, hard = 0.15): THREE.CanvasTexture {
  const [cv, c] = makeCanvas(size);
  const g = c.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(hard, 'rgba(255,255,255,0.85)');
  g.addColorStop(0.45, 'rgba(255,255,255,0.22)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** 光線（曳光・レーザー）。横に長く、中心線が明るい */
export function beamTexture(): THREE.CanvasTexture {
  const [cv, c] = makeCanvas(64, 32);
  const g = c.createLinearGradient(0, 0, 0, 32);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.35, 'rgba(255,255,255,0.35)');
  g.addColorStop(0.5, 'rgba(255,255,255,1)');
  g.addColorStop(0.65, 'rgba(255,255,255,0.35)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.fillRect(0, 0, 64, 32);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

/** 銃口の光（放射状の筋） */
export function flashTexture(size = 128): THREE.CanvasTexture {
  const [cv, c] = makeCanvas(size);
  const rnd = prng(42);
  c.translate(size / 2, size / 2);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, size / 2);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.25, 'rgba(255,255,255,0.6)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g;
  c.beginPath();
  c.arc(0, 0, size * 0.28, 0, Math.PI * 2);
  c.fill();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + rnd() * 0.4;
    const l = size * (0.3 + rnd() * 0.2);
    const w = 0.09 + rnd() * 0.08;
    const lg = c.createLinearGradient(0, 0, Math.cos(a) * l, Math.sin(a) * l);
    lg.addColorStop(0, 'rgba(255,255,255,0.95)');
    lg.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = lg;
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(Math.cos(a - w) * l, Math.sin(a - w) * l);
    c.lineTo(Math.cos(a + w) * l, Math.sin(a + w) * l);
    c.fill();
  }
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
