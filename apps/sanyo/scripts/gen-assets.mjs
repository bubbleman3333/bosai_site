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

const rows = [
  ['税抜 1,980円 → 税込', '2,178円'],
  ['10,000円の30%+10%オフ', '6,300円'],
  ['月給30万円の手取り', '約24万円'],
  ['3,000万円・1.5%・35年', '91,855円/月'],
];
const og = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f7f5ef;font-family:'Hiragino Sans','Noto Sans JP',IPAGothic,sans-serif;color:#1b2420;display:flex;align-items:center;gap:60px;padding:0 76px;overflow:hidden;position:relative}
body::after{content:'';position:absolute;left:0;right:0;bottom:0;height:20px;background:#0f6b4f}
.l{flex:1}.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:48px}.brand img{width:76px;height:76px}
.brand small{font-size:22px;border:2px solid #d9d3c3;border-radius:99px;padding:2px 14px;color:#4a554f;font-weight:700}
h1{font-size:62px;line-height:1.25;margin:32px 0 18px;white-space:nowrap}h1 em{font-style:normal;color:#0f6b4f}
p{font-size:25px;margin:0;color:#4a554f;line-height:1.55}
.r{width:430px;background:#fff;padding:26px 28px 30px;box-shadow:0 24px 50px -24px rgba(0,0,0,.35);transform:rotate(-2deg);position:relative;font-feature-settings:'tnum'}
.r::after{content:'';position:absolute;left:0;right:0;bottom:-12px;height:12px;background:radial-gradient(circle at 10px 0,transparent 9px,#fff 10px) 0 0/20px 12px repeat-x}
.t{text-align:center;font-weight:800;font-size:24px;letter-spacing:.2em;border-bottom:2px dashed #c9c2b0;padding-bottom:12px;margin-bottom:8px}
.row{display:flex;justify-content:space-between;align-items:baseline;font-size:21px;padding:9px 0;border-bottom:1px dotted #d9d3c3}.row b{font-size:26px;color:#0f6b4f}
.tot{display:flex;justify-content:space-between;margin-top:14px;font-weight:800;font-size:20px;white-space:nowrap}.tot span{color:#b45309}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Sanyo<small>さんよう</small></div>
<h1>お金の計算、<br><em>まとめてひとつで。</em></h1><p>消費税・割引・手取り・ローン・積立<br>時給換算・％・単価比較・割り勘</p></div>
<div class="r"><div class="t">計算レシート</div>${rows.map(([k, v]) => `<div class="row"><span>${k}</span><b>${v}</b></div>`).join('')}
<div class="tot">誤差なし<span>整数で計算・端数処理を選択</span></div></div></body></html>`;

const icon = (size, pad) => `<!doctype html><html><body style="margin:0;background:#0f6b4f"><img src="${svgUrl}" style="display:block;width:${size - pad * 2}px;height:${size - pad * 2}px;margin:${pad}px"></body></html>`;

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
