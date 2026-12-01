// Komado のアプリとトレイのアイコンを PNG で生成する（外部依存なし）。実行: node scripts/gen-icons.mjs
import { writeFileSync, mkdirSync } from 'node:fs';
import { deflateSync } from 'node:zlib';

function crc32(buf) {
  let c, crc = 0xffffffff;
  for (let n = 0; n < buf.length; n++) {
    c = (crc ^ buf[n]) & 0xff;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    crc = (crc >>> 8) ^ c;
  }
  return (crc ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const td = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(td));
  return Buffer.concat([len, td, crc]);
}
function png(size, pixel) {
  const raw = Buffer.alloc((size * 4 + 1) * size);
  for (let y = 0; y < size; y++) {
    raw[y * (size * 4 + 1)] = 0;
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixel(x / size, y / size);
      const o = y * (size * 4 + 1) + 1 + x * 4;
      raw[o] = r; raw[o + 1] = g; raw[o + 2] = b; raw[o + 3] = a;
    }
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0); ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), chunk('IHDR', ihdr), chunk('IDAT', deflateSync(raw)), chunk('IEND', Buffer.alloc(0))]);
}
const inRound = (x, y, x0, y0, x1, y1, r) => {
  if (x < x0 || x > x1 || y < y0 || y > y1) return false;
  const cx = Math.min(Math.max(x, x0 + r), x1 - r), cy = Math.min(Math.max(y, y0 + r), y1 - r);
  return (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
};
// 小窓のアイコン: 角丸の四角に、時計の輪（4 分の 3 まで進んだ弧）と中心の小さな窓
const smooth = (d, w) => Math.max(0, Math.min(1, 0.5 - d / w)); // ふちをなめらかに
function komado(x, y, { ring, rest, dot, aa = 0.004 }) {
  const dx = x - 0.5, dy = y - 0.5;
  const r = Math.hypot(dx, dy);
  let ang = Math.atan2(dx, -dy); // 12 時から時計回り
  if (ang < 0) ang += Math.PI * 2;
  const band = Math.abs(r - 0.32) - 0.06;
  const inRing = smooth(band, aa * 2);
  const inDot = smooth(r - 0.12, aa * 2);
  if (inDot > 0) return [...dot.slice(0, 3), Math.round(dot[3] * inDot)];
  if (inRing > 0) {
    const c = ang <= Math.PI * 1.5 ? ring : rest;
    return [...c.slice(0, 3), Math.round(c[3] * inRing)];
  }
  return [0, 0, 0, 0];
}
const blend = (a, b) => {
  const t = b[3] / 255;
  return [0, 1, 2].map((i) => Math.round(a[i] * (1 - t) + b[i] * t)).concat(255);
};
mkdirSync('build', { recursive: true });
const NAVY = [29, 36, 51, 255], CORAL = [232, 102, 79, 255], PAPER = [246, 244, 239, 255], DIM = [246, 244, 239, 70];
writeFileSync('build/icon.png', png(1024, (x, y) => {
  if (!inRound(x, y, 0, 0, 1, 1, 0.22)) return [0, 0, 0, 0];
  const k = komado(x, y, { ring: CORAL, rest: DIM, dot: PAPER, aa: 0.002 });
  return k[3] ? blend(NAVY, k) : NAVY;
}));
// トレイ: Windows/Linux は色付き、Mac はテンプレート画像（黒＋透過）
writeFileSync('build/tray.png', png(32, (x, y) => komado(x, y, { ring: CORAL, rest: [120, 128, 140, 255], dot: CORAL, aa: 0.03 })));
const BLACK = [0, 0, 0, 255];
writeFileSync('build/trayTemplate.png', png(22, (x, y) => komado(x, y, { ring: BLACK, rest: [0, 0, 0, 90], dot: BLACK, aa: 0.045 })));
writeFileSync('build/trayTemplate@2x.png', png(44, (x, y) => komado(x, y, { ring: BLACK, rest: [0, 0, 0, 90], dot: BLACK, aa: 0.023 })));
console.log('icons written');
