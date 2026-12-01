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
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f4f6f3;font-family:'Hiragino Sans','Noto Sans JP','WenQuanYi Zen Hei',sans-serif;color:#142023;display:flex;align-items:center;gap:56px;padding:0 72px;overflow:hidden;position:relative}
body::before{content:'';position:absolute;right:-160px;top:-160px;width:620px;height:620px;border-radius:50%;background:repeating-conic-gradient(from 0deg,#0b6e62 0 0.6deg,transparent 0.6deg 6deg);opacity:.12}
.l{flex:1;position:relative}.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:50px}.brand img{width:80px;height:80px;border-radius:18px}
.brand small{font-size:22px;border:2px solid #9fb3ad;border-radius:99px;padding:2px 14px;color:#4b5a5e;font-weight:700}
h1{font-size:50px;line-height:1.3;margin:26px 0 16px}h1 em{font-style:normal;color:#0b6e62}
p{font-size:25px;margin:0;color:#4b5a5e;line-height:1.5}
.card{position:relative;width:440px;background:#142023;color:#fff;border-radius:28px;padding:34px 30px;text-align:center;box-shadow:0 10px 30px rgba(20,32,35,.25)}
.card .t{font-size:30px;color:#9fe3d6;font-weight:700}.card .n{font-family:ui-monospace,monospace;font-size:120px;font-weight:700;letter-spacing:-2px;margin:6px 0}
.bar{height:14px;border-radius:7px;background:#2b3b40;overflow:hidden}.bar span{display:block;height:100%;width:62%;background:linear-gradient(90deg,#5fd4c2,#f7c948)}
.chips{display:flex;gap:10px;justify-content:center;margin-top:18px}.chips b{font-size:22px;background:#0b6e62;border-radius:99px;padding:6px 16px}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Tokei<small>とけい</small></div>
<h1>ワンタップで、<br><em>すぐ数える。</em></h1><p>タイマー・ストップウォッチ・インターバル<br>プレゼンの全画面、世界時計・時報まで</p></div>
<div class="card"><div class="t">3分タイマー</div><div class="n">02:14</div><div class="bar"><span></span></div><div class="chips"><b>1分</b><b>3分</b><b>5分</b><b>10分</b></div></div></body></html>`;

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
