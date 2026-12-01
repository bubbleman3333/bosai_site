// OGP 画像（1200×630）とアプリアイコン（PNG）を public/ に生成する。生成物はリポジトリに入れる。
// 前提: Playwright と Chromium（PW_CHROMIUM_PATH、無ければ /opt/pw-browsers/chromium）。日本語フォント（IPAGothic など）
// 使い方: npm run gen:assets
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const svg = readFileSync(resolve(root, 'public/favicon.svg'), 'utf8');
const svgUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
const executablePath = process.env.PW_CHROMIUM_PATH || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);

const cells = (text, n) => [...text.padEnd(n, '　')].slice(0, n).map((c) => `<span>${c === '　' ? '' : c}</span>`).join('');
const og = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#fbf8f1;font-family:'Hiragino Sans','Noto Sans JP',IPAGothic,sans-serif;color:#1f2330;display:flex;align-items:center;gap:52px;padding:0 70px;overflow:hidden;position:relative}
body::after{content:'';position:absolute;left:0;right:0;bottom:0;height:18px;background:#b83a12}
.l{flex:1}.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:46px;letter-spacing:.02em}.brand img{width:76px;height:76px}
.brand small{font-size:22px;border:2px solid #cfc4ad;border-radius:99px;padding:2px 14px;color:#565c6b;font-weight:700}
h1{font-size:58px;line-height:1.25;margin:34px 0 20px;white-space:nowrap}h1 em{font-style:normal;color:#b83a12}
p{font-size:27px;margin:0;color:#565c6b}
.r{width:390px;background:#fff;border-radius:18px;padding:26px;box-shadow:0 24px 50px -24px rgba(0,0,0,.35);transform:rotate(2deg)}
.n{display:flex;align-items:baseline;gap:8px;margin-bottom:14px}.n b{font-size:64px;color:#b83a12;line-height:1}.n span{font-size:24px;font-weight:700}
.g{display:grid;grid-template-columns:repeat(10,1fr);border:2px solid rgba(184,58,18,.35)}
.g span{aspect-ratio:1;border-right:1px solid rgba(184,58,18,.3);border-bottom:1px solid rgba(184,58,18,.3);display:flex;align-items:center;justify-content:center;font-size:22px}
.t{margin-top:14px;font-size:20px;font-weight:700;color:#1b6e40}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Mojikazoe<small>もじかぞえ</small></div>
<h1>文字数カウント＆<br><em>文章チェック</em></h1><p>原稿用紙換算・X の残り文字数・ら抜き言葉も。<br>入力した文章は外部に送信しません。</p></div>
<div class="r"><div class="n"><b>1,284</b><span>字</span></div><div class="g">${cells('　吾輩は猫である。名前はまだ無い。どこで生まれたかとんと見当がつかぬ', 40)}</div><div class="t">✓ 目標 1,200〜1,600 字の範囲内</div></div></body></html>`;

const icon = (size, pad) => `<!doctype html><html><body style="margin:0;background:#b83a12"><img src="${svgUrl}" style="display:block;width:${size - pad * 2}px;height:${size - pad * 2}px;margin:${pad}px"></body></html>`;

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
  await shot(icon(192, 16), 192, 192, 'icon-192.png');
  await shot(icon(512, 44), 512, 512, 'icon-512.png');
  await shot(icon(180, 0), 180, 180, 'apple-touch-icon.png');
} finally {
  await browser.close();
}
