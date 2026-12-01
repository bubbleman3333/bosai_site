// アプリとトレイのアイコン（棚にスクショが並ぶ形）を PNG で生成する（外部依存なし）。実行: node scripts/gen-icons.mjs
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
// 棚: 3 段の板と、上 2 段に立てかけた「画面」（角丸の四角）
function shelf(board, card, accent, x, y) {
  const boards = [0.3, 0.58, 0.86];
  for (const b of boards) if (inRound(x, y, 0.1, b, 0.9, b + 0.07, 0.03)) return board;
  if (inRound(x, y, 0.16, 0.1, 0.46, 0.3, 0.04)) return card;
  if (inRound(x, y, 0.52, 0.14, 0.78, 0.3, 0.04)) return accent;
  if (inRound(x, y, 0.2, 0.38, 0.56, 0.58, 0.04)) return accent;
  if (inRound(x, y, 0.6, 0.42, 0.84, 0.58, 0.04)) return card;
  if (inRound(x, y, 0.16, 0.7, 0.4, 0.86, 0.04)) return card;
  return [0, 0, 0, 0];
}
mkdirSync('build', { recursive: true });
const NAVY = [46, 74, 98, 255], PAPER = [244, 241, 234, 255], MUSTARD = [217, 151, 30, 255], WHITE = [255, 255, 255, 255];
writeFileSync('build/icon.png', png(1024, (x, y) => {
  if (!inRound(x, y, 0, 0, 1, 1, 0.22)) return [0, 0, 0, 0];
  const s = shelf(PAPER, WHITE, MUSTARD, (x - 0.12) / 0.76, (y - 0.12) / 0.76);
  return s[3] ? s : NAVY;
}));
// トレイ: Windows/Linux は色付き、Mac はテンプレート画像（黒＋透過）
writeFileSync('build/tray.png', png(32, (x, y) => shelf(NAVY, NAVY, MUSTARD, x, y)));
const K = [0, 0, 0, 255];
writeFileSync('build/trayTemplate.png', png(22, (x, y) => shelf(K, K, K, x, y)));
writeFileSync('build/trayTemplate@2x.png', png(44, (x, y) => shelf(K, K, K, x, y)));
console.log('icons written');
