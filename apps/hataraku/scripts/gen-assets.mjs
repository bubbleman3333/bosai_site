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
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f6f2ea;font-family:'Hiragino Sans','Noto Sans JP','WenQuanYi Zen Hei',sans-serif;color:#1b2422;display:flex;align-items:center;gap:56px;padding:0 72px;overflow:hidden;position:relative}
body::before{content:'';position:absolute;left:0;right:0;top:0;height:18px;background:#14544d}body::after{content:'';position:absolute;left:0;right:0;bottom:0;height:10px;background:#ef8a5d}
.l{flex:1;position:relative}.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:50px;letter-spacing:.03em}.brand img{width:80px;height:80px;border-radius:18px}
.brand small{font-size:22px;border:2px solid #84908c;border-radius:999px;padding:2px 14px;color:#4f5b58;font-weight:700;letter-spacing:0}
h1{font-size:54px;line-height:1.3;margin:26px 0 16px}h1 em{font-style:normal;color:#a2421b}
p{font-size:25px;margin:0;color:#4f5b58;line-height:1.5}
.card{position:relative;width:450px;background:#fff;border:2px solid #dcd4c4;border-radius:22px;padding:24px 30px;box-shadow:0 10px 30px rgba(27,36,34,.14)}
.card .t{font-size:22px;font-weight:700;color:#4f5b58}.card .n{font-family:ui-monospace,monospace;font-size:62px;font-weight:800;color:#14544d;margin:0 0 6px}
.row{display:flex;justify-content:space-between;font-size:22px;padding:5px 0;border-bottom:1px solid #efe9dd}.row b{font-family:ui-monospace,monospace}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Hataraku<small>はたらく</small></div>
<h1>残業代・有給休暇・<br><em>勤務時間の計算。</em></h1><p>タイムカード・深夜手当・36協定<br>無料・登録なし・入力は送信しません</p></div>
<div class="card"><div class="t">今月の残業代（目安）</div><div class="n">¥58,975</div>
<div class="row"><span>時間外 25%</span><b>24:30</b></div><div class="row"><span>深夜 22〜5時</span><b>6:00</b></div><div class="row"><span>法定休日 35%</span><b>8:00</b></div><div class="row"><span>有給の残り</span><b>14.5 日</b></div></div></body></html>`;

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
