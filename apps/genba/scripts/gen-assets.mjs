// OGP 画像（1200×630）・アプリアイコンを public/ に生成する。生成物はリポジトリに入れる。
// 前提: Playwright と Chromium（PW_CHROMIUM_PATH、無ければ /opt/pw-browsers/chromium）。日本語フォント
// 使い方:
//   npm run gen:assets
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pub = (f) => resolve(root, 'public', f);
const svg = readFileSync(pub('favicon.svg'), 'utf8');
const svgUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
const executablePath = process.env.PW_CHROMIUM_PATH || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);

const og = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#0f2a31;font-family:'Hiragino Sans','Noto Sans JP','Noto Sans CJK JP',IPAGothic,sans-serif;color:#fff;overflow:hidden;position:relative}
.l{position:absolute;left:64px;top:56px;width:600px}
.brand{display:flex;align-items:center;gap:16px;font-weight:700;font-size:40px}.brand img{width:68px;height:68px;border-radius:14px}
h1{font-size:62px;line-height:1.35;margin:56px 0 20px}
p{font-size:28px;line-height:1.6;margin:0;color:#cfe6ea}
.pc{position:absolute;left:690px;top:70px;width:600px;height:500px;background:#fff;color:#17252a;border-radius:14px 0 0 14px;overflow:hidden}
.bar{display:flex;align-items:center;gap:20px;padding:14px 24px;background:#e2e9e8;font-size:34px;font-weight:700}
.bar small{font-size:20px;font-weight:400}
.m{padding:20px 26px 0;font-size:24px;line-height:1.5}.m b{display:block;font-size:20px;color:#4c5d61}
.c{margin:12px 26px 0;padding:10px 18px;border:2px solid #0b6170;border-radius:8px;font-size:22px;width:440px}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Genba</div>
<h1>今日も、<br>客先に出社する。</h1><p>SES エンジニアの仕事体験ゲーム<br>無料・ブラウザで遊べる</p></div>
<div class="pc"><div class="bar">17:52 <small>3 か月目・出社</small></div>
<div class="m"><b>客先リーダー</b>【至急】本番で画面が開かない<br>という連絡が来ています！</div>
<div class="c">まず影響の範囲を見ます</div><div class="c">黙って元に戻す</div>
<div class="m"><b>自社の営業</b>作業報告書、明日の午前中までに<br>お願いします！</div></div></body></html>`;

const icon = (size, pad) => `<!doctype html><html><body style="margin:0;background:#0f2a31"><img src="${svgUrl}" style="display:block;width:${size - pad * 2}px;height:${size - pad * 2}px;margin:${pad}px"></body></html>`;

const browser = await chromium.launch(executablePath ? { executablePath } : {});
try {
  const shot = async (html, w, h, file) => {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.setContent(html, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    writeFileSync(pub(file), await page.screenshot(file.endsWith('.jpg') ? { type: 'jpeg', quality: 86 } : { type: 'png' }));
    await page.close();
    console.log('wrote public/' + file);
  };
  await shot(og, 1200, 630, 'og.jpg');
  await shot(icon(192, 12), 192, 192, 'icon-192.png');
  await shot(icon(512, 40), 512, 512, 'icon-512.png');
  await shot(icon(180, 6), 180, 180, 'apple-touch-icon.png');
} finally {
  await browser.close();
}
