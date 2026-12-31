/** 質感と看板。すべてその場で canvas に描く（外部の画像は使わない） */
import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type Texture } from 'three';

const FONT = "'Hiragino Sans','Noto Sans JP','Noto Sans CJK JP','Yu Gothic UI',Meiryo,sans-serif";
type C2 = CanvasRenderingContext2D;
const cache = new Map<string, Texture>();

export function paint(key: string, w: number, h: number, draw: (g: C2, w: number, h: number) => void, repeat = false): Texture {
  const hit = cache.get(key);
  if (hit) return hit;
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!, w, h);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  t.anisotropy = 8;
  if (repeat) t.wrapS = t.wrapT = RepeatWrapping;
  cache.set(key, t);
  return t;
}
export function dropTextures(): void {
  for (const t of cache.values()) t.dispose();
  cache.clear();
}
/** 毎回同じ模様になる乱数 */
export function seeded(n: number): () => number {
  let a = n >>> 0;
  return () => {
    a = (Math.imul(a, 1664525) + 1013904223) >>> 0;
    return a / 4294967296;
  };
}
const speckle = (g: C2, w: number, h: number, n: number, dark: number, light: number, r = seeded(7)) => {
  for (let i = 0; i < n; i++) {
    g.fillStyle = r() < 0.5 ? `rgba(0,0,0,${dark * r()})` : `rgba(255,255,255,${light * r()})`;
    g.fillRect(r() * w, r() * h, 1 + r() * 2, 1 + r() * 2);
  }
};
export const carpet = (a: string, b: string) => paint(`carpet${a}${b}`, 512, 512, (g, w) => {
  const s = w / 2;
  for (let i = 0; i < 4; i++) {
    const x = (i % 2) * s;
    const y = Math.floor(i / 2) * s;
    g.fillStyle = i === 0 || i === 3 ? a : b;
    g.fillRect(x, y, s, s);
    g.strokeStyle = 'rgba(0,0,0,.10)';
    g.lineWidth = 1;
    for (let k = 0; k < s; k += 5) {
      g.beginPath();
      if (i === 0 || i === 3) (g.moveTo(x + k, y), g.lineTo(x + k, y + s));
      else (g.moveTo(x, y + k), g.lineTo(x + s, y + k));
      g.stroke();
    }
  }
  speckle(g, w, w, 16000, 0.16, 0.1);
}, true);
export const wood = (base: string, dark: string) => paint(`wood${base}`, 512, 512, (g, w, h) => {
  const r = seeded(21);
  for (let i = 0; i < 4; i++) {
    g.fillStyle = base;
    g.fillRect(0, (i * h) / 4, w, h / 4);
    g.fillStyle = `rgba(0,0,0,${0.02 + r() * 0.1})`;
    g.fillRect(0, (i * h) / 4, w, h / 4);
    g.strokeStyle = dark;
    for (let k = 0; k < 16; k++) {
      g.globalAlpha = 0.08 + r() * 0.12;
      const y = (i * h) / 4 + r() * (h / 4);
      g.beginPath();
      g.moveTo(0, y);
      g.bezierCurveTo(w * 0.3, y + r() * 10 - 5, w * 0.6, y + r() * 10 - 5, w, y);
      g.stroke();
    }
    g.globalAlpha = 0.5;
    g.fillStyle = dark;
    g.fillRect(0, (i * h) / 4, w, 1.5);
    g.fillRect(r() * w, (i * h) / 4, 1.5, h / 4);
    g.globalAlpha = 1;
  }
}, true);
export const stone = (base: string) => paint(`stone${base}`, 512, 512, (g, w, h) => {
  g.fillStyle = base;
  g.fillRect(0, 0, w, h);
  speckle(g, w, h, 14000, 0.1, 0.16);
  g.strokeStyle = 'rgba(0,0,0,.22)';
  g.lineWidth = 2;
  g.strokeRect(0, 0, w / 2, h / 2);
  g.strokeRect(w / 2, 0, w / 2, h / 2);
  g.strokeRect(0, h / 2, w / 2, h / 2);
  g.strokeRect(w / 2, h / 2, w / 2, h / 2);
}, true);
export const ceiling = () => paint('ceiling', 256, 256, (g, w, h) => {
  g.fillStyle = '#eef0ef';
  g.fillRect(0, 0, w, h);
  speckle(g, w, h, 2600, 0.14, 0);
  g.strokeStyle = 'rgba(0,0,0,.16)';
  g.lineWidth = 2;
  g.strokeRect(0, 0, w, h);
}, true);
export const plaster = () => paint('plaster', 256, 256, (g, w, h) => {
  g.fillStyle = '#ffffff';
  g.fillRect(0, 0, w, h);
}, true);
export const asphalt = () => paint('asphalt', 512, 512, (g, w, h) => {
  g.fillStyle = '#4c5054';
  g.fillRect(0, 0, w, h);
  speckle(g, w, h, 22000, 0.25, 0.14);
}, true);

/** ビルの壁。lit = 夜の窓明かり（発光だけに使う） */
export const facade = (kind: number, lit: boolean) => paint(`facade${kind}${lit}`, 256, 256, (g, w, h) => {
  const wall = ['#aab4bd', '#c7bfb2', '#8d9aa8', '#b9c2c4'][kind];
  const glass = ['#5f7f97', '#6e8290', '#5a7890', '#7896a6'][kind];
  g.fillStyle = lit ? '#000' : wall;
  g.fillRect(0, 0, w, h);
  const r = seeded(90 + kind);
  const cols = kind === 0 ? 4 : kind === 2 ? 8 : 5;
  const cw = w / cols;
  const rh = h / 4;
  for (let y = 0; y < 4; y++) for (let x = 0; x < cols; x++) {
    const v = r();
    const q = r();
    g.fillStyle = lit ? (v < 0.5 ? (q < 0.7 ? '#ffe2a8' : '#dcecff') : '#05070c') : glass;
    const p = kind === 2 ? 1.5 : 6;
    g.fillRect(x * cw + p, y * rh + 12, cw - p * 2, rh - 24);
    if (!lit) {
      g.fillStyle = `rgba(255,255,255,${v * 0.22})`;
      g.fillRect(x * cw + p, y * rh + 12, cw - p * 2, (rh - 24) * q);
    }
  }
}, true);
/** 接地の影（家具や人の足もと） */
export const blobTex = () => paint('blob', 128, 128, (g) => {
  const a = g.createRadialGradient(64, 64, 8, 64, 64, 64);
  a.addColorStop(0, 'rgba(0,0,0,.62)');
  a.addColorStop(0.55, 'rgba(0,0,0,.28)');
  a.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = a;
  g.fillRect(0, 0, 128, 128);
});
/** 壁ぎわ・机の下の影（横長） */
export const edgeTex = () => paint('edge', 4, 64, (g) => {
  const a = g.createLinearGradient(0, 0, 0, 64);
  a.addColorStop(0, 'rgba(0,0,0,.4)');
  a.addColorStop(0.4, 'rgba(0,0,0,.12)');
  a.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = a;
  g.fillRect(0, 0, 4, 64);
});

export type SignLine = { t: string; s?: number; c?: string; b?: boolean };
/** 文字の看板。lines は上から順に、中央か左に置く */
export function sign(lines: SignLine[], o: { w: number; h: number; bg: string; fg: string; left?: boolean; border?: string; bar?: string }): Texture {
  return paint(`sign${JSON.stringify([lines, o])}`, o.w, o.h, (g, w, h) => {
    g.fillStyle = o.bg;
    g.fillRect(0, 0, w, h);
    if (o.bar) {
      g.fillStyle = o.bar;
      g.fillRect(0, 0, w, h * 0.1);
    }
    if (o.border) {
      g.strokeStyle = o.border;
      g.lineWidth = 8;
      g.strokeRect(4, 4, w - 8, h - 8);
    }
    const total = lines.reduce((a, l) => a + (l.s ?? 40) * 1.4, 0);
    let y = (h - total) / 2 + (o.bar ? h * 0.05 : 0);
    g.textBaseline = 'middle';
    g.textAlign = o.left ? 'left' : 'center';
    for (const l of lines) {
      const s = l.s ?? 40;
      g.font = `${l.b === false ? 400 : 700} ${s}px ${FONT}`;
      g.fillStyle = l.c ?? o.fg;
      g.fillText(l.t, o.left ? w * 0.06 : w / 2, y + s * 0.7, w * 0.9);
      y += s * 1.4;
    }
  });
}
/** 仕事中の画面。0 コード 1 表 2 チャット 3 図 */
export const screen = (kind: number) => paint(`screen${kind}`, 512, 288, (g, w, h) => {
  const r = seeded(kind * 31 + 5);
  if (kind === 0) {
    g.fillStyle = '#101a26';
    g.fillRect(0, 0, w, h);
    g.fillStyle = '#1a2737';
    g.fillRect(0, 0, 90, h);
    const col = ['#7cc7ff', '#c6e08a', '#f0b37e', '#d6dee8', '#8492a6'];
    for (let i = 0; i < 19; i++) {
      let x = 108 + [0, 14, 28, 28, 14][Math.floor(r() * 5)];
      for (let k = 0; k < 2 + r() * 4; k++) {
        const l = 18 + r() * 66;
        g.fillStyle = col[Math.floor(r() * 5)];
        g.fillRect(x, 12 + i * 14.4, l, 6);
        x += l + 8;
      }
      g.fillStyle = '#52657c';
      if (i < 14) g.fillRect(12, 16 + i * 17, 30 + r() * 40, 6);
    }
    return;
  }
  g.fillStyle = '#f6f8f8';
  g.fillRect(0, 0, w, h);
  g.fillStyle = kind === 1 ? '#1f7a4d' : '#0b6170';
  g.fillRect(0, 0, w, 24);
  if (kind === 1) {
    g.strokeStyle = '#c8d2d2';
    for (let x = 0; x < w; x += 58) (g.beginPath(), g.moveTo(x, 24), g.lineTo(x, h), g.stroke());
    for (let y = 24; y < h; y += 17) (g.beginPath(), g.moveTo(0, y), g.lineTo(w, y), g.stroke());
    for (let i = 0; i < 80; i++) {
      g.fillStyle = r() < 0.12 ? '#c0392b' : '#4a5a5e';
      g.fillRect(6 + Math.floor(r() * 8) * 58, 30 + Math.floor(r() * 15) * 17, 16 + r() * 28, 6);
    }
  } else if (kind === 2) {
    g.fillStyle = '#e2e9e8';
    g.fillRect(0, 24, 120, h);
    for (let i = 0; i < 6; i++) {
      const me = r() < 0.35;
      g.fillStyle = me ? '#cfe8ec' : '#ffffff';
      g.fillRect(me ? 250 : 136, 36 + i * 41, 230, 32);
      g.fillStyle = '#5b6b6e';
      g.fillRect(me ? 260 : 146, 45 + i * 41, 80 + r() * 110, 5);
      g.fillRect(me ? 260 : 146, 55 + i * 41, 40 + r() * 80, 5);
    }
  } else {
    for (let i = 0; i < 9; i++) {
      const bh = 40 + r() * 140;
      g.fillStyle = i % 3 ? '#2f8fa0' : '#f0a63c';
      g.fillRect(40 + i * 50, h - 20 - bh, 30, bh);
    }
  }
});
export const poster = (i: number) => paint(`poster${i}`, 256, 360, (g, w, h) => {
  const p = [
    ['#0b6170', '#ffc247', '情報は', '持ち出さない', '情報セキュリティ月間'],
    ['#f4ede0', '#c8503c', '共連れ', '禁止', '1 人ずつ、かざす'],
    ['#2c3e66', '#8fd3ff', '残業は', '事前に相談', '総務からのお願い'],
    ['#e9f1e4', '#3c7d4c', 'ゆずりあう', '朝の電車', 'リュックは前に'],
    ['#fff3d6', '#d9822b', '駅前の英会話', '体験 0 円', '（架空の広告です）'],
    ['#3b2a4a', '#ff9ec4', '温泉へ、', '帰ろう。', '（架空の広告です）'],
  ][i % 6];
  g.fillStyle = p[0];
  g.fillRect(0, 0, w, h);
  g.fillStyle = p[1];
  g.beginPath();
  if (i % 3 === 0) g.arc(w / 2, 100, 58, 0, 7);
  else if (i % 3 === 1) g.rect(58, 46, 140, 104);
  else (g.moveTo(w / 2, 40), g.lineTo(200, 156), g.lineTo(56, 156));
  g.fill();
  g.textAlign = 'center';
  g.font = `700 38px ${FONT}`;
  g.fillText(p[2], w / 2, 222, w - 20);
  g.fillText(p[3], w / 2, 270, w - 20);
  g.font = `400 18px ${FONT}`;
  g.fillText(p[4], w / 2, 326, w - 20);
});
export const board = () => paint('board', 1024, 512, (g, w, h) => {
  g.fillStyle = '#fbfcfc';
  g.fillRect(0, 0, w, h);
  g.font = `700 40px ${FONT}`;
  g.fillStyle = '#1c4fa0';
  g.fillText('今週のリリース: 金曜 → 月曜？', 40, 70);
  g.fillStyle = '#c23b2e';
  g.fillText('仕様書は 03_新 を見る！', 40, 140);
  g.strokeStyle = '#2a2f33';
  g.lineWidth = 5;
  g.font = `400 28px ${FONT}`;
  g.fillStyle = '#2a2f33';
  [['画面', 90], ['受付 API', 380], ['夜間処理', 690]].forEach(([t, x]) => {
    g.strokeRect(x as number, 230, 200, 90);
    g.fillText(t as string, (x as number) + 40, 285);
  });
  g.beginPath();
  g.moveTo(290, 275);
  g.lineTo(380, 275);
  g.moveTo(580, 275);
  g.lineTo(690, 275);
  g.stroke();
  g.fillStyle = '#c23b2e';
  g.fillText('↑ ここが遅い', 690, 380);
});
