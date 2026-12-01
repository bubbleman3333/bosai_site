// OGP 画像（1200×630）とアイコン（PNG）を public/ に生成する。生成物はリポジトリに入れる。
// 前提: Playwright と Chromium（PW_CHROMIUM_PATH、無ければ /opt/pw-browsers/chromium）と日本語フォント。
// 使い方: npm run gen:assets
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const svg = readFileSync(resolve(root, 'public/favicon.svg'), 'utf8');
const svgUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
const executablePath = process.env.PW_CHROMIUM_PATH || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);

const cats = [
  ['文章', '#3b4fb8', '文字数・文章チェック'],
  ['計算', '#1f6fa8', '日数・年齢・和暦'],
  ['画像と PDF', '#b3365f', '圧縮・変換・QR'],
  ['お金', '#2d7a32', '税込・手取り・精算'],
  ['仕事の書類', '#8a5a14', '請求書・見積書'],
  ['暮らし', '#b4471c', '祝日・年齢早見表'],
];
const og = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f3f5f1;font-family:'Hiragino Sans','Noto Sans JP',IPAGothic,sans-serif;color:#16211e;padding:64px 72px;position:relative;overflow:hidden}
body::after{content:'';position:absolute;left:0;right:0;bottom:0;height:20px;background:#0b6b5b}
.brand{display:flex;align-items:center;gap:18px;font-weight:800;font-size:50px}.brand img{width:84px;height:84px}
.brand small{font-size:24px;border:2px solid #a9b6af;border-radius:99px;padding:2px 16px;color:#44514c;font-weight:700}
h1{font-size:62px;margin:30px 0 8px}p{font-size:28px;margin:0;color:#44514c}
.g{display:grid;grid-template-columns:repeat(3,1fr);gap:16px;margin-top:34px}
.c{background:#fff;border:1px solid #d3dbd5;border-top:8px solid var(--c);border-radius:14px;padding:12px 18px}
.c b{display:block;font-size:28px}.c span{font-size:20px;color:#5b6863}
</style></head><body><div class="brand"><img src="${svgUrl}">Dougubako<small>どうぐばこ</small></div>
<h1>無料ツールの入口</h1><p>登録不要・ブラウザだけで。やりたいことで検索して、すぐ使える。</p>
<div class="g">${cats.map(([n, c, s]) => `<div class="c" style="--c:${c}"><b>${n}</b><span>${s}</span></div>`).join('')}</div></body></html>`;

const icon = (size, pad) => `<!doctype html><html><body style="margin:0;background:#f3f5f1"><img src="${svgUrl}" style="display:block;width:${size - pad * 2}px;height:${size - pad * 2}px;margin:${pad}px"></body></html>`;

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
  await shot(icon(180, 14), 180, 180, 'apple-touch-icon.png');
  await shot(icon(192, 16), 192, 192, 'icon-192.png');
  await shot(icon(512, 44), 512, 512, 'icon-512.png');
} finally {
  await browser.close();
}
