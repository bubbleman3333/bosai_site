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

const chip = (t) => `<span class="chip">${t}</span>`;
const og = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f8f5f0;font-family:'Hiragino Sans','Noto Sans JP',IPAGothic,sans-serif;color:#22201d;padding:60px 70px;overflow:hidden;position:relative}
body::before{content:'';position:absolute;left:0;right:0;top:0;height:16px;background:#b4432a}
.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:46px}.brand img{width:76px;height:76px}
.brand small{font-size:22px;border:2px solid #ddd5c9;border-radius:99px;padding:2px 14px;color:#5f5850;font-weight:700}
h1{font-size:58px;line-height:1.3;margin:28px 0 12px}h1 em{font-style:normal;color:#b4432a}
.sub{font-size:26px;color:#5f5850;margin:0 0 26px;font-weight:700}
.chips{display:flex;flex-wrap:wrap;gap:10px;max-width:640px}.chip{border:2px solid #ddd5c9;background:#fff;border-radius:99px;padding:6px 18px;font-size:24px;font-weight:800}
.card{position:absolute;right:70px;top:150px;width:360px;background:#fff;border:3px solid #b4432a;border-radius:24px;padding:26px 30px;text-align:center}
.card p{margin:0;font-size:24px;color:#5f5850;font-weight:700}.card b{display:block;font-size:110px;line-height:1.1;color:#b4432a}
.card span{display:inline-block;margin-top:8px;padding:4px 18px;border-radius:99px;background:#dff2e5;color:#1d6b3c;border:2px solid #1d6b3c;font-size:26px;font-weight:800}
.bar{height:16px;border-radius:99px;margin-top:20px;background:linear-gradient(90deg,#9cc7f5 0 14%,#8fe0a8 14% 40%,#ffcc80 40% 80%,#ffa49c 80%);position:relative}
.bar i{position:absolute;left:30%;top:-5px;width:8px;height:26px;border-radius:4px;background:#22201d}
</style></head><body><div class="brand"><img src="${svgUrl}">Karada<small>からだ</small></div>
<h1>からだの数字を、<br><em>やさしく計算。</em></h1>
<p class="sub">計算式と出典つき・入力は外部に送りません</p>
<div class="chips">${['BMI・適正体重', '基礎代謝', '必要カロリー', '運動・歩数', '体脂肪率', '妊娠週数', '水分', '睡眠', '体重の記録'].map(chip).join('')}</div>
<div class="card"><p>BMI</p><b>22.5</b><span>普通体重</span><div class="bar"><i></i></div></div></body></html>`;

const icon = (size, pad) => `<!doctype html><html><body style="margin:0;background:#b4432a"><img src="${svgUrl}" style="display:block;width:${size - pad * 2}px;height:${size - pad * 2}px;margin:${pad}px"></body></html>`;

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
