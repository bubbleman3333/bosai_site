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

const days = Array.from({ length: 35 }, (_, i) => i - 1);
const cal = days
  .map((d) => {
    const n = d + 1;
    const cls = n < 1 || n > 31 ? 'o' : d % 7 === 5 ? 's' : d % 7 === 4 ? 'a' : n === 23 ? 'h' : '';
    const mark = n === 15 ? ' m' : '';
    return `<span class="${cls}${mark}">${n >= 1 && n <= 31 ? n : ''}</span>`;
  })
  .join('');
const og = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f6f4ee;font-family:'Hiragino Sans','Noto Sans JP',IPAGothic,sans-serif;color:#1d232b;display:flex;align-items:center;gap:56px;padding:0 72px;overflow:hidden;position:relative}
body::before{content:'';position:absolute;left:0;top:0;bottom:0;width:22px;background:#1f5a85}
.l{flex:1}.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:46px}.brand img{width:76px;height:76px}
.brand small{font-size:22px;border:2px solid #d8d2c4;border-radius:99px;padding:2px 14px;color:#4b5360;font-weight:700}
h1{font-size:60px;line-height:1.25;margin:30px 0 18px;white-space:nowrap}h1 em{font-style:normal;color:#1f5a85}
p{font-size:26px;margin:0;color:#4b5360;line-height:1.5}
.r{width:400px;background:#fff;border-radius:20px;padding:24px 26px;box-shadow:0 24px 50px -24px rgba(0,0,0,.35);transform:rotate(2deg)}
.t{display:flex;justify-content:space-between;align-items:baseline;font-weight:800;font-size:26px;margin-bottom:10px}.t b{color:#b3261e;font-size:22px}
.g{display:grid;grid-template-columns:repeat(7,1fr);gap:4px;text-align:center;font-size:20px;font-weight:700}
.g span{height:40px;display:flex;align-items:center;justify-content:center;border-radius:8px}
.g .s{color:#b3261e}.g .a{color:#1c59b0}.g .h{background:#fde8e4;color:#b3261e}.g .m{outline:3px solid #b3261e;outline-offset:-3px;border-radius:50%}
.res{margin-top:14px;border-top:2px dashed #d8d2c4;padding-top:12px;font-size:22px;font-weight:700}.res span{color:#1f5a85;font-size:34px}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Hizuke<small>ひづけ</small></div>
<h1>日付の計算、<br><em>まとめてひとつで。</em></h1><p>日数・何日後・営業日・締め切り<br>年齢・学年・和暦・時間</p></div>
<div class="r"><div class="t">2026年12月<b>締め切り</b></div><div class="g">${['日', '月', '火', '水', '木', '金', '土'].map((w) => `<span>${w}</span>`).join('')}${cal}</div>
<div class="res">14日以内 → <span>12月15日（火）</span></div></div></body></html>`;

const icon = (size, pad) => `<!doctype html><html><body style="margin:0;background:#1f5a85"><img src="${svgUrl}" style="display:block;width:${size - pad * 2}px;height:${size - pad * 2}px;margin:${pad}px"></body></html>`;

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
  await shot(icon(192, 20), 192, 192, 'icon-192.png');
  await shot(icon(512, 52), 512, 512, 'icon-512.png');
  await shot(icon(180, 8), 180, 180, 'apple-touch-icon.png');
} finally {
  await browser.close();
}
