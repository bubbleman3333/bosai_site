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
  ['佐藤', '○', '○', '×'],
  ['鈴木', '○', '△', '○'],
  ['高橋', '×', '○', '○'],
  ['田中', '○', '○', '△'],
];
const cell = (m) => `<td class="m${m === '○' ? 2 : m === '△' ? 1 : 0}">${m}</td>`;
const og = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#fbf8f3;font-family:'Hiragino Sans','Noto Sans JP',IPAGothic,sans-serif;color:#1d2027;display:flex;align-items:center;gap:52px;padding:0 70px;overflow:hidden;position:relative}
body::before{content:'';position:absolute;left:0;right:0;bottom:0;height:20px;background:#b8401a}
.l{flex:1}.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:46px}.brand img{width:76px;height:76px}
.brand small{font-size:22px;border:2px solid #e3dccf;border-radius:99px;padding:2px 14px;color:#5a5f6b;font-weight:700}
h1{font-size:56px;line-height:1.28;margin:28px 0 18px}h1 em{font-style:normal;color:#b8401a}
p{font-size:26px;margin:0;color:#5a5f6b;line-height:1.5}
.r{width:430px;background:#fff;border-radius:22px;padding:22px 24px;box-shadow:0 24px 50px -24px rgba(0,0,0,.35);transform:rotate(-1.5deg)}
.t{font-weight:800;font-size:24px;margin-bottom:10px}
table{border-collapse:collapse;width:100%;font-size:22px;text-align:center}th,td{padding:7px 4px;border-bottom:1px solid #e3dccf}th{font-size:17px;color:#5a5f6b}
td:first-child{text-align:left;font-weight:700}.m2{background:#ddf3e4;color:#17663b;font-weight:900}.m1{background:#fdefc8;color:#7a5200;font-weight:900}.m0{background:#ebe9e5;color:#555a63}
.best{background:#ddf3e4;color:#17663b}.res{margin-top:12px;font-size:22px;font-weight:800}.res span{color:#b8401a}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Hiroba<small>ひろば</small></div>
<h1>日程調整と出欠、<br><em>登録なしでまとめて。</em></h1><p>URL を LINE で送るだけ<br>回答コードを貼れば集計表に</p></div>
<div class="r"><div class="t">忘年会の日程調整</div><table><tr><th></th><th>12/18(金)</th><th class="best">12/19(土)</th><th>12/25(金)</th></tr>
${rows.map((r) => `<tr><td>${r[0]}</td>${r.slice(1).map(cell).join('')}</tr>`).join('')}</table>
<div class="res">おすすめ → <span>12/19（土）○3 △1</span></div></div></body></html>`;

const icon = (size, pad) => `<!doctype html><html><body style="margin:0;background:#b8401a"><img src="${svgUrl}" style="display:block;width:${size - pad * 2}px;height:${size - pad * 2}px;margin:${pad}px"></body></html>`;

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
