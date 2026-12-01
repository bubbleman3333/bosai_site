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

const row = (k, v, cls = '') => `<div class="row ${cls}"><span>${k}</span><i></i><b>${v}</b></div>`;
const og = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f3fbfa;font-family:'Hiragino Sans','Noto Sans JP',IPAGothic,sans-serif;color:#12383a;display:flex;align-items:center;gap:56px;padding:0 72px;overflow:hidden;position:relative}
body::before{content:'';position:absolute;left:0;right:0;bottom:0;height:18px;background:#0b7c7c}
.l{flex:1}.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:46px}.brand img{width:76px;height:76px;border-radius:16px}
.brand small{font-size:22px;border:2px solid #9cc6c2;border-radius:99px;padding:2px 14px;color:#4c6a6c;font-weight:700}
h1{font-size:44px;line-height:1.3;margin:26px 0 16px}h1 em{font-style:normal;color:#0b7c7c}
p{font-size:25px;margin:0;color:#4c6a6c;line-height:1.5}
.tag{width:440px;background:#cdefed;padding:3px;clip-path:polygon(30px 0,100% 0,100% 100%,30px 100%,0 calc(100% - 30px),0 30px);transform:rotate(-2deg)}
.in{background:#fff;padding:22px 26px 20px 56px;clip-path:polygon(29px 0,100% 0,100% 100%,29px 100%,0 calc(100% - 29px),0 29px);position:relative}
.in::before{content:'';position:absolute;left:18px;top:24px;width:16px;height:16px;border-radius:50%;background:#f3fbfa;border:3px solid #cdefed}
.lab{font-size:20px;font-weight:700;color:#4c6a6c}.pay{font-size:64px;font-weight:800;color:#0b7c7c;line-height:1.2}
.row{display:flex;align-items:baseline;gap:8px;font-size:22px;color:#4c6a6c}.row i{flex:1;border-bottom:3px dotted #cfe5e3}.row b{color:#12383a}
.row.p b,.row.p span{color:#0a6d6d;font-weight:800}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Tedori<small>てどり</small></div>
<h1>フリマの手取りと利益を、<br><em>出品前に一瞬で。</em></h1><p>メルカリ・ラクマ・Yahoo!フリマ<br>手数料・送料の比較、逆算、値下げの下限まで</p></div>
<div class="tag"><div class="in"><div class="lab">手取り（メルカリ）</div><div class="pay">¥2,490</div>
${row('販売価格', '¥3,000')}${row('販売手数料', '−¥300')}${row('送料（ネコポス）', '−¥210')}${row('仕入れ値', '−¥1,000')}${row('利益', '¥1,490', 'p')}</div></div></body></html>`;

const icon = (size, pad) => `<!doctype html><html><body style="margin:0;background:#0b7c7c"><img src="${svgUrl}" style="display:block;width:${size - pad * 2}px;height:${size - pad * 2}px;margin:${pad}px"></body></html>`;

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
  await shot(icon(192, 0), 192, 192, 'icon-192.png');
  await shot(icon(512, 0), 512, 512, 'icon-512.png');
  await shot(icon(180, 0), 180, 180, 'apple-touch-icon.png');
} finally {
  await browser.close();
}
