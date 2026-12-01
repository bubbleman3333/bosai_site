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
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#fbf6ee;font-family:'Hiragino Sans','Noto Sans JP','WenQuanYi Zen Hei',sans-serif;color:#2b211b;display:flex;align-items:center;gap:56px;padding:0 72px;overflow:hidden;position:relative}
body::before{content:'';position:absolute;left:-140px;bottom:-160px;width:520px;height:520px;border-radius:50%;background:#f8e3d8}
.l{flex:1;position:relative}.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:50px}.brand img{width:80px;height:80px;border-radius:18px}
.brand small{font-size:22px;border:2px solid #9a8a7b;border-radius:99px;padding:2px 14px;color:#5c5048;font-weight:700}
h1{font-size:52px;line-height:1.3;margin:26px 0 16px}h1 em{font-style:normal;color:#a8401f}
p{font-size:25px;margin:0;color:#5c5048;line-height:1.5}
.card{position:relative;width:440px;background:#fff;border:2px solid #e4d8c8;border-radius:28px;padding:22px 26px;box-shadow:0 10px 30px rgba(43,33,27,.18)}
.card h2{margin:0 0 8px;font-size:26px}.row{display:flex;align-items:center;gap:12px;font-size:23px;padding:7px 0;border-top:1px dashed #e4d8c8}
.c{font-size:16px;font-weight:700;border-radius:8px;padding:2px 8px;background:#f8e3d8}.c.s{background:#e2efe2}.c.k{background:#f3ebdf}
.big{margin-top:12px;background:#f8e3d8;border-radius:16px;padding:10px 14px;font-size:24px}.big b{font-size:34px;color:#a8401f}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Kondate<small>こんだて</small></div>
<h1>大さじ何グラム？から<br><em>1週間の献立</em>まで。</h1><p>分量の換算・人数換算・献立の自動作成<br>買い物リスト・在庫メモ。無料・登録なし</p></div>
<div class="card"><h2>📅 月曜日の献立</h2>
<div class="row"><span class="c">主菜</span>豚のしょうが焼き</div><div class="row"><span class="c s">副菜</span>きんぴらごぼう</div><div class="row"><span class="c k">汁物</span>豆腐とわかめのみそ汁</div>
<div class="big">砂糖 大さじ1 ＝ <b>約 9 g</b></div></div></body></html>`;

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
