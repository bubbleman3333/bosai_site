// OGP 画像（1200×630）とアプリアイコン（PNG）を public/ に生成する。生成物はリポジトリに入れる。
// 前提: Playwright と Chromium（PW_CHROMIUM_PATH、無ければ /opt/pw-browsers/chromium）。日本語フォント
// 使い方: npm run gen:assets
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const svg = readFileSync(resolve(root, 'public/favicon.svg'), 'utf8');
const svgUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
const executablePath = process.env.PW_CHROMIUM_PATH || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);

const CHIPS = [
  ['藍色', '#165e83'], ['紅色', '#d7003a'], ['山吹色', '#f8b500'], ['萌黄', '#aacf53'],
  ['浅葱色', '#00a3af'], ['藤色', '#bbbcde'], ['朱色', '#eb6101'], ['墨', '#595857'],
];
const ink = (hex) => {
  const n = parseInt(hex.slice(1), 16), c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
  const L = 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
  return 1.05 / (L + 0.05) >= (L + 0.05) / 0.05 ? '#fff' : '#000';
};
const og = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f7f4ec;font-family:'Hiragino Sans','Noto Sans JP',IPAGothic,sans-serif;color:#1f1d1a;display:flex;align-items:center;gap:44px;padding:0 60px 0 70px;overflow:hidden;position:relative}
body::before{content:'';position:absolute;left:0;right:0;bottom:0;height:18px;background:linear-gradient(90deg,#165e83,#00a3af,#aacf53,#f8b500,#eb6101,#d7003a,#bbbcde)}
.l{flex:1}.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:50px;font-family:'Hiragino Mincho ProN','Noto Serif JP',serif}.brand img{width:80px;height:80px}
.brand small{font-family:'Noto Sans JP',sans-serif;font-size:22px;border:2px solid #d9d1bf;border-radius:99px;padding:2px 14px;color:#5b564c;font-weight:700}
h1{font-size:48px;line-height:1.35;margin:26px 0 22px;white-space:nowrap}h1 em{font-style:normal;color:#165e83}
.tags{display:flex;flex-wrap:wrap;gap:10px;max-width:620px}.tags span{font-size:23px;font-weight:700;background:#fffdf8;border:2px solid #d9d1bf;border-radius:99px;padding:4px 16px}
.grid{display:grid;grid-template-columns:repeat(2,190px);gap:10px}.c{height:104px;border-radius:14px;padding:10px 12px;display:flex;flex-direction:column;justify-content:flex-end;font-weight:800;font-size:22px}.c small{font-family:monospace;font-size:16px;font-weight:600}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Iro<small>いろ</small></div>
<h1>カラーコードと<em>配色</em>、<br>和色の色見本まで。</h1>
<div class="tags"><span>HEX・RGB 変換</span><span>配色</span><span>コントラスト</span><span>色覚</span><span>和色一覧</span><span>画像から抽出</span></div></div>
<div class="grid">${CHIPS.map(([n, h]) => `<div class="c" style="background:${h};color:${ink(h)}">${n}<small>${h}</small></div>`).join('')}</div></body></html>`;

const icon = (size, pad) => `<!doctype html><html><body style="margin:0;background:#fbfaf5"><img src="${svgUrl}" style="display:block;width:${size - pad * 2}px;height:${size - pad * 2}px;margin:${pad}px"></body></html>`;

const browser = await chromium.launch(executablePath ? { executablePath } : {});
try {
  const shot = async (html, w, h, file) => {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.setContent(html, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    writeFileSync(resolve(root, 'public', file), await page.screenshot({ type: 'png' }));
    await page.close();
    console.log('wrote public/' + file);
  };
  await shot(og, 1200, 630, 'og.png');
  await shot(icon(192, 0), 192, 192, 'icon-192.png');
  await shot(icon(512, 40), 512, 512, 'icon-512.png');
  await shot(icon(180, 0), 180, 180, 'apple-touch-icon.png');
} finally {
  await browser.close();
}
