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

const row = (a, b) => `<div class="row"><span>${a}</span><b>${b}</b></div>`;
const og = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#faf7ee;font-family:'Hiragino Sans','Noto Sans JP','WenQuanYi Zen Hei',sans-serif;color:#1c2040;display:flex;align-items:center;gap:48px;padding:0 72px;overflow:hidden;position:relative;
background-image:linear-gradient(rgba(47,63,158,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(47,63,158,.07) 1px,transparent 1px);background-size:30px 30px}
.tape{position:absolute;left:0;right:0;bottom:0;height:44px;background:repeating-linear-gradient(90deg,#4a3700 0 2px,transparent 2px 15px) 0 0/100% 14px no-repeat,repeating-linear-gradient(90deg,#4a3700 0 2px,transparent 2px 75px) 0 0/100% 24px no-repeat,#f5c542}
.l{flex:1}.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:50px}.brand img{width:80px;height:80px;border-radius:18px}
.brand small{font-size:22px;border:2px solid #a9a48e;border-radius:99px;padding:2px 14px;color:#555a75;font-weight:700}
h1{font-size:46px;line-height:1.3;margin:26px 0 16px}h1 em{font-style:normal;color:#2f3f9e}
p{font-size:25px;margin:0;color:#555a75;line-height:1.5}
.card{width:420px;background:#fff;border-radius:22px;padding:26px 30px;border-left:12px solid #f5c542;box-shadow:0 8px 30px rgba(28,32,64,.12)}
.row{display:flex;justify-content:space-between;align-items:baseline;font-size:26px;padding:10px 0;border-bottom:2px dashed #ddd8c6}.row:last-child{border:0}
.row b{font-family:ui-monospace,monospace;font-size:30px;color:#2f3f9e}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Hakaru<small>はかる</small></div>
<h1>単位もサイズも、<br><em>入れた瞬間に換算。</em></h1><p>坪・畳・インチ・ポンド・華氏<br>靴・服・指輪のサイズ、大さじの重さまで</p></div>
<div class="card">${row('1 坪', '3.3058 m²')}${row('1 インチ', '2.54 cm')}${row('1 ポンド', '453.6 g')}${row('350 °F', '176.7 °C')}${row('US 9（靴）', '27 cm')}</div><div class="tape"></div></body></html>`;

const icon = (size) => `<!doctype html><html><body style="margin:0"><img src="${svgUrl}" style="display:block;width:${size}px;height:${size}px"></body></html>`;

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
  await shot(icon(192), 192, 192, 'icon-192.png');
  await shot(icon(512), 512, 512, 'icon-512.png');
  await shot(icon(180), 180, 180, 'apple-touch-icon.png');
} finally {
  await browser.close();
}
