// アプリとトレイのアイコンを PNG で生成する（外部依存なし）。実行: node scripts/gen-icons.mjs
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
// 引き出し（たんす）のアイコン: 角丸の箱に 2 段の引き出しと取っ手
function drawer(fg, bg, x, y) {
  if (!inRound(x, y, 0.08, 0.1, 0.92, 0.9, 0.14)) return [0, 0, 0, 0];
  const slot = (y0, y1) => inRound(x, y, 0.18, y0, 0.82, y1, 0.05);
  const handle = (yc) => inRound(x, y, 0.4, yc - 0.035, 0.6, yc + 0.035, 0.035);
  if (handle(0.32) || handle(0.66)) return fg;
  if (slot(0.2, 0.46) || slot(0.54, 0.8)) return bg;
  return fg;
}
mkdirSync('build', { recursive: true });
const BROWN = [181, 86, 43, 255], CREAM = [251, 248, 243, 255];
writeFileSync('build/icon.png', png(1024, (x, y) => {
  if (!inRound(x, y, 0, 0, 1, 1, 0.22)) return [0, 0, 0, 0];
  const d = drawer(CREAM, BROWN, (x - 0.16) / 0.68, (y - 0.16) / 0.68);
  return d[3] ? d : BROWN;
}));
// トレイ: Windows/Linux は色付き、Mac はテンプレート画像（黒＋透過）
writeFileSync('build/tray.png', png(32, (x, y) => drawer(BROWN, [0, 0, 0, 0], x, y)));
writeFileSync('build/trayTemplate.png', png(22, (x, y) => drawer([0, 0, 0, 255], [0, 0, 0, 0], x, y)));
writeFileSync('build/trayTemplate@2x.png', png(44, (x, y) => drawer([0, 0, 0, 255], [0, 0, 0, 0], x, y)));
console.log('icons written');
