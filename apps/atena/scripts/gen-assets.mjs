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
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f6f2ea;font-family:'Hiragino Sans','Noto Sans JP','IPAGothic',sans-serif;color:#22201c;display:flex;align-items:center;gap:40px;padding:0 60px;overflow:hidden}
.l{flex:1}.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:56px}.brand img{width:84px;height:84px;border-radius:18px}
.brand small{font-size:22px;border:2px solid #8f8676;border-radius:99px;padding:2px 14px;color:#5c564c;font-weight:700}
h1{font-size:46px;line-height:1.3;margin:24px 0 14px}h1 em{font-style:normal;color:#b4361f}
p{font-size:25px;margin:0;color:#5c564c;line-height:1.55}
.cards{position:relative;width:470px;height:520px}
.env{position:absolute;right:0;top:10px;width:250px;height:490px;background:#fff;border:2px solid #d9d0c0;border-radius:6px;box-shadow:0 12px 30px rgba(40,30,20,.16)}
.zip{position:absolute;top:26px;right:18px;display:flex;gap:6px}.zip b{width:22px;height:32px;border:2px solid #d33b2c;display:grid;place-items:center;font-size:20px;font-weight:500}.zip b:nth-child(3){margin-right:6px}
.v{position:absolute;writing-mode:vertical-rl;font-family:'Noto Serif JP','IPAGothic',sans-serif;white-space:nowrap}
.addr{right:22px;top:84px;font-size:21px;line-height:1.6}.name{right:92px;top:110px;font-size:44px;font-weight:600;letter-spacing:.08em}
.label{position:absolute;left:0;top:40px;width:225px;background:#fff;border:2px solid #d9d0c0;border-radius:6px;box-shadow:0 12px 30px rgba(40,30,20,.16);padding:16px 18px;font-size:17px;line-height:1.5}
.label .n{font-size:22px;font-weight:700}
.meishi{position:absolute;left:0;top:300px;width:225px;height:152px;background:#fff;border:2px solid #d9d0c0;border-radius:6px;box-shadow:0 12px 30px rgba(40,30,20,.16);padding:14px 16px;border-left:14px solid #b4361f}
.meishi .c{font-size:14px;font-weight:700;color:#b4361f}.meishi .n{font-size:26px;font-weight:800;margin-top:20px}.meishi .i{font-size:12px;color:#444}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Atena<small>あてな</small></div>
<h1>住所録から、<br><em>ラベル・封筒・名刺</em>まで。</h1><p>A4 ラベル 10〜44 面・長形3号・はがき縦書き<br>CSV 取り込み・連名・敬称・ずれ補正</p></div>
<div class="cards"><div class="env"><div class="zip"><b>1</b><b>0</b><b>2</b><b>0</b><b>0</b><b>8</b><b>2</b></div>
<div class="v addr">東京都千代田区一番町一二ー三</div><div class="v name">山田　太郎　様</div></div>
<div class="label">〒530-0001<br>大阪市北区梅田1-2-34<br><span class="n">佐藤 一郎 様</span></div>
<div class="meishi"><div class="c">株式会社みどり商事</div><div class="n">高橋 健</div><div class="i">TEL 03-0000-0000</div></div></div></body></html>`;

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
