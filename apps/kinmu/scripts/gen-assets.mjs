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

const P = { 早: '#bfdbfe', 遅: '#fed7aa', 夜: '#c4b5fd', 明: '#ede9fe', 休: '#e5e7eb', 日: '#bbf7d0' };
const rows = [
  ['山田', '早早休遅遅夜明休早'],
  ['佐藤', '遅休早早休早遅夜明'],
  ['鈴木', '夜明休日日遅休早早'],
  ['高橋', '日日夜明休早早遅休'],
  ['田中', '休遅遅休夜明日日遅'],
];
const days = ['1', '2', '3', '4', '5', '6', '7', '8', '9'];
const dows = ['金', '土', '日', '月', '火', '水', '木', '金', '土'];
const table = `<table><tr><th></th>${days.map((d, i) => `<th class="${dows[i] === '土' ? 'sat' : dows[i] === '日' ? 'sun' : ''}">${d}<small>${dows[i]}</small></th>`).join('')}</tr>${rows
  .map(([n, s]) => `<tr><th class="n">${n}</th>${[...s].map((c) => `<td style="background:${P[c]}">${c}</td>`).join('')}</tr>`)
  .join('')}</table>`;
const og = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f4f7f6;font-family:'Hiragino Sans','Noto Sans JP',IPAGothic,sans-serif;color:#10201e;display:flex;align-items:center;gap:36px;padding:0 50px 0 64px;overflow:hidden;position:relative}
body::before{content:'';position:absolute;left:0;right:0;bottom:0;height:18px;background:#0f766e}
.l{flex:1}.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:46px}.brand img{width:76px;height:76px}
.brand small{font-size:22px;border:2px solid #cfe0dc;border-radius:99px;padding:2px 14px;color:#4b5f5b;font-weight:700}
h1{font-size:44px;line-height:1.35;margin:24px 0 22px;white-space:nowrap}h1 em{font-style:normal;color:#0f766e}
.chips{display:flex;flex-wrap:wrap;gap:10px;max-width:560px}.chips span{font-size:23px;font-weight:700;background:#fff;border:2px solid #cfe0dc;border-radius:99px;padding:4px 16px}
table{border-collapse:collapse;background:#fff;box-shadow:0 10px 30px rgba(15,60,55,.15);border-radius:12px;overflow:hidden;font-size:24px;font-weight:800}
th,td{border:2px solid #fff;width:46px;height:54px;text-align:center}th{background:#e7f1ef;font-size:20px;line-height:1.05}th small{display:block;font-size:14px;font-weight:600}
th.n{width:84px;font-size:20px}.sat{color:#1d4ed8}.sun{color:#b91c1c}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Kinmu<small>きんむ</small></div>
<h1>シフト表・勤務表を<br><em>自動で作って</em>、すぐ印刷。</h1>
<div class="chips"><span>自動作成</span><span>希望休</span><span>連勤上限</span><span>夜勤明け</span><span>人件費の集計</span><span>A4・A3 印刷</span><span>Excel CSV</span></div></div>
${table}</body></html>`;

const icon = (size, pad) => `<!doctype html><html><body style="margin:0;background:#0f766e"><img src="${svgUrl}" style="display:block;width:${size - pad * 2}px;height:${size - pad * 2}px;margin:${pad}px"></body></html>`;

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
