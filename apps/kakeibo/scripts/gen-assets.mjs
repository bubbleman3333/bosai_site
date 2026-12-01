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

const og = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#faf7f0;font-family:'Hiragino Sans','Noto Sans JP','WenQuanYi Zen Hei',sans-serif;color:#1d2330;display:flex;align-items:center;gap:56px;padding:0 72px;overflow:hidden;position:relative}
body::before{content:'';position:absolute;inset:0;background:repeating-linear-gradient(0deg,transparent 0 45px,#e9e2d3 45px 47px);opacity:.6}
.l{flex:1;position:relative}.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:50px}.brand img{width:80px;height:80px;border-radius:18px}
.brand small{font-size:22px;border:2px solid #9c968a;border-radius:99px;padding:2px 14px;color:#545b69;font-weight:700}
h1{font-size:52px;line-height:1.3;margin:26px 0 16px}h1 em{font-style:normal;color:#b8402b}
p{font-size:25px;margin:0;color:#545b69;line-height:1.5}
.card{position:relative;width:440px;background:#284b8c;color:#fff;border-radius:28px;padding:30px 30px;box-shadow:0 10px 30px rgba(29,35,48,.25)}
.card .t{font-size:24px;font-weight:700;opacity:.9}.card .n{font-family:ui-monospace,monospace;font-size:76px;font-weight:700;margin:2px 0 4px}
.row{display:flex;justify-content:space-between;font-size:24px;margin-top:6px}.row b{font-family:ui-monospace,monospace}
.bar{height:14px;border-radius:7px;background:rgba(255,255,255,.25);overflow:hidden;margin-top:14px}.bar span{display:block;height:100%;width:58%;background:#fff}
.chips{display:flex;gap:10px;margin-top:20px;flex-wrap:wrap}.chips b{font-size:22px;background:#faf7f0;color:#1d2330;border-radius:12px;padding:6px 14px}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Kakeibo<small>かけいぼ</small></div>
<h1>3タップで記帳、<br><em>続けやすい家計簿。</em></h1><p>無料・登録なし。予算の残りが毎日わかる<br>データは端末の中だけ・オフライン対応</p></div>
<div class="card"><div class="t">予算の残り（あと 21 日）</div><div class="n">¥100,000</div><div class="row"><span>1日あたり使える</span><b>¥4,761</b></div><div class="bar"><span></span></div>
<div class="chips"><b>🍙 食費</b><b>🍜 外食</b><b>🚃 交通</b></div></div></body></html>`;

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
