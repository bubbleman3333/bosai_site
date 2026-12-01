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

const C = { p: '#f6c9c4', r: '#f6dfa6', m: '#c7e8c3', li: '#bcdcf2', ri: '#d8cdf3' };
const rowKeys = [
  ['Q', 'p'], ['W', 'r'], ['E', 'm'], ['R', 'li'], ['T', 'li'], ['Y', 'ri'], ['U', 'ri'], ['I', 'm'], ['O', 'r'], ['P', 'p'],
];
const home = [['A', 'p'], ['S', 'r'], ['D', 'm'], ['F', 'li'], ['G', 'li'], ['H', 'ri'], ['J', 'ri'], ['K', 'm'], ['L', 'r'], [';', 'p']];
const keys = (r, pad, next) => `<div class="row" style="padding-left:${pad}px">${r.map(([k, f]) => `<span class="k${k === next ? ' n' : ''}" style="background:${C[f]}">${k}</span>`).join('')}</div>`;
const og = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f6f4ee;font-family:'Hiragino Sans','Noto Sans JP',IPAGothic,sans-serif;color:#1d232b;padding:60px 70px;overflow:hidden;position:relative}
body::before{content:'';position:absolute;left:0;right:0;top:0;height:16px;background:#0b7a62}
.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:46px}.brand img{width:76px;height:76px}
.brand small{font-size:22px;border:2px solid #d8d3c6;border-radius:99px;padding:2px 14px;color:#535d68;font-weight:700}
h1{font-size:54px;line-height:1.3;margin:24px 0 10px}h1 em{font-style:normal;color:#0b7a62}
.sub{font-size:26px;color:#535d68;margin:0 0 26px;font-weight:700}
.row{display:flex;gap:10px;margin-bottom:10px}.k{width:70px;height:62px;border-radius:12px;border:2px solid #d8d3c6;border-bottom-width:5px;display:grid;place-items:center;font-size:28px;font-weight:800;font-family:monospace}
.k.n{outline:5px solid #1d232b;outline-offset:2px}
.type{position:absolute;right:70px;top:150px;background:#fff;border:2px solid #0b7a62;border-radius:20px;padding:20px 28px;font-size:40px;font-weight:800;text-align:center}
.type small{display:block;font-family:monospace;font-size:28px;color:#8a929b}.type small b{background:#0b7a62;color:#fff;border-radius:4px}
</style></head><body><div class="brand"><img src="${svgUrl}">Tatan<small>たたん</small></div>
<h1>タイピング練習、<br><em>きょうも「たたん」と。</em></h1>
<p class="sub">ローマ字入力・速度測定・ホームポジション・英語</p>
${keys(rowKeys, 0, '')}${keys(home, 24, 'F')}
<div class="type">いそがばまわれ<small>isogab<b>a</b>maware</small></div></body></html>`;

const icon = (size, pad) => `<!doctype html><html><body style="margin:0;background:#0b7a62"><img src="${svgUrl}" style="display:block;width:${size - pad * 2}px;height:${size - pad * 2}px;margin:${pad}px"></body></html>`;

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
  await shot(icon(192, 12), 192, 192, 'icon-192.png');
  await shot(icon(512, 40), 512, 512, 'icon-512.png');
  await shot(icon(180, 6), 180, 180, 'apple-touch-icon.png');
} finally {
  await browser.close();
}
