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
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f6f4ee;font-family:'Hiragino Sans','Noto Sans JP','WenQuanYi Zen Hei',sans-serif;color:#1b2421;display:flex;align-items:center;gap:40px;padding:0 60px;overflow:hidden;position:relative}
.l{flex:1;position:relative}.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:50px}.brand img{width:80px;height:80px;border-radius:18px}
.brand small{font-size:22px;background:#dcefe8;color:#1f6f5c;border-radius:8px;padding:2px 14px;font-weight:700}
h1{font-size:44px;line-height:1.35;margin:26px 0 16px;white-space:nowrap}h1 em{font-style:normal;color:#c2492a}
p{font-size:25px;margin:0;color:#56625d;line-height:1.5}
.stack{position:relative;width:440px;height:330px}
.c{position:absolute;inset:0;background:#fff;border-radius:22px;border-top:12px solid #1f6f5c;box-shadow:0 10px 30px rgba(27,36,33,.2);background-image:repeating-linear-gradient(180deg,transparent 0 47px,#e4eef2 47px 49px);background-position:0 60px;display:grid;place-items:center;text-align:center}
.c.b{transform:rotate(7deg) translate(18px,8px);background:#cfe9df}
.w{font-size:64px;font-weight:800}.m{font-size:30px;color:#1f6f5c;font-weight:700;border-top:3px dashed #8f978f;padding-top:8px;margin-top:6px}
.r{position:absolute;left:0;right:0;bottom:-70px;display:flex;gap:10px;justify-content:center}.r b{font-size:19px;border-radius:12px;padding:8px 12px;white-space:nowrap}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Oboeru<small>おぼえる</small></div>
<h1>忘れる前に、<br><em>ちょうどいい日に復習。</em></h1><p>無料・登録なしの暗記カード・単語帳<br>入力・4択・赤シート・印刷・読み上げ</p></div>
<div class="stack"><div class="c b"></div><div class="c"><div><div class="w">remember</div><div class="m">覚えている・思い出す</div></div></div>
<div class="r"><b style="background:#fde8e6;color:#b3261e">もう一度</b><b style="background:#fdf0d6;color:#8a5300">難しい 2日</b><b style="background:#ddf3e6;color:#1d6b45">普通 3日</b><b style="background:#e1ecfa;color:#1f5b99">簡単 6日</b></div></div></body></html>`;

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
