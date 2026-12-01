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

const COLORS = ['#ff6b6b', '#ffc53d', '#4cd0a0', '#4db8ff', '#b38cff', '#ff9ad5', '#f9a03f', '#5b6ee1'];
const LABELS = ['佐藤', '鈴木', '高橋', '田中', '伊藤', '渡辺', '山本', '中村'];
const wheel = (() => {
  const C = 200, R = 190;
  const p = (deg) => { const r = ((deg - 90) * Math.PI) / 180; return `${(C + R * Math.cos(r)).toFixed(2)} ${(C + R * Math.sin(r)).toFixed(2)}`; };
  let out = '';
  for (let i = 0; i < 8; i++) {
    const a = i * 45, b = a + 45, mid = a + 22.5;
    out += `<path d="M ${C} ${C} L ${p(a)} A ${R} ${R} 0 0 1 ${p(b)} Z" fill="${COLORS[i]}" stroke="#fff" stroke-width="3"/>`;
    const flip = mid > 180;
    out += `<text transform="rotate(${flip ? mid + 90 : mid - 90} ${C} ${C})" x="${flip ? C - R * 0.88 : C + R * 0.88}" y="${C}" text-anchor="${flip ? 'start' : 'end'}" dominant-baseline="middle" font-size="28" font-weight="800" fill="#1b1d2a">${LABELS[i]}</text>`;
  }
  return `<svg viewBox="0 0 400 400" width="430" height="430" style="transform:rotate(-8deg)"><g>${out}</g><circle cx="200" cy="200" r="190" fill="none" stroke="#1b1d2a" stroke-width="8"/><circle cx="200" cy="200" r="46" fill="#3d3fb8" stroke="#fff" stroke-width="6"/><text x="200" y="202" text-anchor="middle" dominant-baseline="middle" font-size="26" font-weight="900" fill="#fff">回す</text></svg>`;
})();
const og = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f5f6fb;font-family:'Hiragino Sans','Noto Sans JP',IPAGothic,sans-serif;color:#1b1d2a;display:flex;align-items:center;gap:40px;padding:0 60px 0 70px;overflow:hidden;position:relative}
body::before{content:'';position:absolute;left:0;right:0;bottom:0;height:20px;background:#3d3fb8}
.l{flex:1}.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:46px}.brand img{width:76px;height:76px}
.brand small{font-size:22px;border:2px solid #d9dcea;border-radius:99px;padding:2px 14px;color:#545a6e;font-weight:700}
h1{font-size:50px;line-height:1.3;margin:26px 0 22px;white-space:nowrap}h1 em{font-style:normal;color:#3d3fb8}
.chips{display:flex;flex-wrap:wrap;gap:10px;max-width:600px}.chips span{font-size:24px;font-weight:700;background:#fff;border:2px solid #d9dcea;border-radius:99px;padding:4px 16px}
.wrap{position:relative}.ptr{position:absolute;left:50%;top:-6px;transform:translateX(-50%);width:0;height:0;border-left:22px solid transparent;border-right:22px solid transparent;border-top:40px solid #c2410c}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Kujibiki<small>くじびき</small></div>
<h1>抽選・ルーレット・<br><em>チーム分け</em>を、公平に。</h1>
<div class="chips"><span>ルーレット</span><span>抽選</span><span>チーム分け</span><span>あみだくじ</span><span>順番決め</span><span>席替え</span><span>ビンゴ</span><span>サイコロ</span></div></div>
<div class="wrap">${wheel}<div class="ptr"></div></div></body></html>`;

const icon = (size, pad) => `<!doctype html><html><body style="margin:0;background:#3d3fb8"><img src="${svgUrl}" style="display:block;width:${size - pad * 2}px;height:${size - pad * 2}px;margin:${pad}px"></body></html>`;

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
