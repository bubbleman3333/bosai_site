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
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f2f5f3;background-image:linear-gradient(#e1e8e4 1px,transparent 1px),linear-gradient(90deg,#e1e8e4 1px,transparent 1px);background-size:30px 30px;font-family:'Hiragino Sans','Noto Sans JP','IPAGothic','WenQuanYi Zen Hei',sans-serif;color:#15221d;display:flex;align-items:center;gap:44px;padding:0 64px;overflow:hidden}
.l{flex:1}.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:54px}.brand img{width:84px;height:84px;border-radius:18px}
.brand small{font-size:22px;border:2px solid #7d8f87;border-radius:99px;padding:2px 14px;color:#485851;font-weight:700}
h1{font-size:50px;line-height:1.32;margin:24px 0 14px}h1 em{font-style:normal;color:#0b6e58}
p{font-size:24px;margin:0;color:#485851;line-height:1.55}
.card{width:500px;background:#fff;border:2px solid #7d8f87;border-radius:18px;overflow:hidden;box-shadow:0 12px 30px rgba(21,34,29,.16);font-size:21px}
table{border-collapse:collapse;width:100%}th,td{border-bottom:1px solid #d0dbd5;border-right:1px solid #d0dbd5;padding:9px 12px;text-align:left;white-space:nowrap}
th{background:#e9efec;font-size:19px}td.s{background:#fff3c4}tr:last-child td{border-bottom:none}
.chips{display:flex;flex-wrap:wrap;gap:8px;padding:12px}.chips b{font-size:18px;background:#0b6e58;color:#fff;border-radius:99px;padding:4px 14px}.chips b.a{background:#9a4a0b}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Hyou<small>ひょう</small></div>
<h1>CSV も Excel も、<br><em>ドロップして整える。</em></h1><p>文字化け・重複削除・住所の分割<br>結合・VLOOKUP・差分・集計</p></div>
<div class="card"><table><tr><th>氏名</th><th>都道府県</th><th>市区町村</th></tr>
<tr><td>山田 太郎</td><td class="s">東京都</td><td class="s">千代田区</td></tr>
<tr><td>佐藤 花子</td><td class="s">大阪府</td><td class="s">大阪市北区</td></tr>
<tr><td>鈴木 一郎</td><td class="s">三重県</td><td class="s">四日市市</td></tr></table>
<div class="chips"><b>CSV → Excel</b><b>JSON</b><b>Markdown</b><b class="a">文字化けなし</b></div></div></body></html>`;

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
