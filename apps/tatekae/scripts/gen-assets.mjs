// OGP 画像（1200×630）とアプリアイコン（PNG）を public/ に生成する。生成物はリポジトリに入れる。
// 前提: Playwright と Chromium（PW_CHROMIUM_PATH、無ければ /opt/pw-browsers/chromium）。日本語フォント（IPAGothic など）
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
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f5f1e8;font-family:'Hiragino Sans','Noto Sans JP',IPAGothic,sans-serif;color:#1c2430;display:flex;align-items:center;gap:56px;padding:0 72px;overflow:hidden;position:relative}
body::before{content:'';position:absolute;left:0;top:0;bottom:0;width:22px;background:#0e5e57}
.l{flex:1}.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:44px;letter-spacing:.02em}.brand img{width:72px;height:72px}
.brand small{font-size:22px;border:2px solid #c9bfab;border-radius:99px;padding:2px 14px;color:#586274;font-weight:700}
h1{font-size:54px;white-space:nowrap;line-height:1.25;margin:36px 0 22px}h1 em{font-style:normal;color:#0e5e57}
p{font-size:28px;margin:0;color:#586274}
.r{width:400px;background:#fffdf8;border-radius:0 0 22px 22px;padding:36px 30px 26px;box-shadow:0 24px 50px -24px rgba(0,0,0,.35);position:relative;transform:rotate(2.5deg)}
.r::before{content:'';position:absolute;left:0;right:0;top:-14px;height:16px;background:radial-gradient(circle at 10px 0,transparent 9px,#fffdf8 10px) 0 0/20px 16px repeat-x}
.r h2{font-size:22px;margin:0 0 14px;color:#586274}.row{display:flex;justify-content:space-between;align-items:center;font-size:24px;font-weight:700;padding:14px 0;border-bottom:2px dashed #ddd5c4}
.row b{font-size:28px}.foot{margin-top:16px;font-size:20px;color:#0e5e57;font-weight:800}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Tatekae<small>たてかえ</small></div>
<h1>割り勘・立替の精算を<br><em>最少の送金回数</em>で。</h1><p>旅行・飲み会・同居に。ログイン不要・無料</p></div>
<div class="r"><h2>精算のしかた</h2><div class="row"><span>けん → あおい</span><b>8,460円</b></div><div class="row"><span>みさき → あおい</span><b>6,770円</b></div><div class="foot">✓ 送金 2 回で終わります</div></div></body></html>`;

const icon = (size, pad) => `<!doctype html><html><body style="margin:0;background:#0e5e57"><img src="${svgUrl}" style="display:block;width:${size - pad * 2}px;height:${size - pad * 2}px;margin:${pad}px"></body></html>`;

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
  // 角丸の外側も緑で塗り、maskable でも欠けないよう余白をとる
  await shot(icon(192, 16), 192, 192, 'icon-192.png');
  await shot(icon(512, 44), 512, 512, 'icon-512.png');
  await shot(icon(180, 0), 180, 180, 'apple-touch-icon.png');
} finally {
  await browser.close();
}
