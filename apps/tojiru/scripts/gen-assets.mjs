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

const sheet = (x, y, r, color, label, w = 150, h = 205) =>
  `<div class="sh" style="left:${x}px;top:${y}px;width:${w}px;height:${h}px;transform:rotate(${r}deg)"><i style="background:${color}"></i><b>${label}</b><u></u><u></u><u class="s"></u></div>`;

const og = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f6f3ec;font-family:'Hiragino Sans','Noto Sans JP',IPAGothic,sans-serif;color:#1d211f;display:flex;align-items:center;padding:0 0 0 72px;overflow:hidden;position:relative}
body::after{content:'';position:absolute;left:0;right:0;bottom:0;height:16px;background:#1f5e4b}
.l{width:600px}.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:46px}.brand img{width:76px;height:76px}
.brand small{font-size:22px;border:2px solid #c4bba9;border-radius:99px;padding:2px 14px;color:#535a56;font-weight:700}
h1{font-size:62px;line-height:1.22;margin:34px 0 22px;white-space:nowrap}h1 em{font-style:normal;color:#1f5e4b}
p{font-size:26px;margin:0;color:#535a56;line-height:1.5}
.safe{display:inline-block;margin-top:22px;background:#e0f2e6;color:#1d6b3f;border-radius:99px;padding:6px 20px;font-size:24px;font-weight:800}
.r{position:relative;flex:1;height:630px}
.sh{position:absolute;background:#fff;border-radius:8px;box-shadow:0 18px 40px -18px rgba(40,34,20,.55),0 1px 2px rgba(0,0,0,.12);padding:18px 16px;overflow:hidden}
.sh i{display:block;position:absolute;left:0;right:0;top:0;height:14px}
.sh b{display:block;font-size:30px;margin:12px 0 18px}
.sh u{display:block;height:9px;border-radius:5px;background:#e6e0d3;margin:10px 0}.sh u.s{width:60%}
.bind{position:absolute;left:262px;top:150px;width:22px;height:330px;border-radius:11px;background:#e29a2c;box-shadow:0 10px 24px -10px rgba(0,0,0,.4)}
.arrow{position:absolute;left:196px;top:290px;font-size:54px;color:#1f5e4b;font-weight:900}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Tojiru<small>とじる</small></div>
<h1>PDF の<em>結合・分割</em><br>ページ編集</h1><p>並べ替え・削除・回転・画像⇔PDF<br>ページ番号・透かし・軽量化</p><span class="safe">アップロードなし・端末の中で処理</span></div>
<div class="r">${sheet(0, 70, -8, '#d0312d', 'p.1')}${sheet(40, 250, 5, '#3a5c9e', 'p.2')}${sheet(-14, 395, -3, '#2f7d64', 'p.3', 205, 150)}
<div class="arrow">→</div><div class="bind"></div>${sheet(296, 140, 0, '#d0312d', '1-3', 180, 245)}${sheet(311, 155, 0, '#e29a2c', '', 180, 245).replace('class="sh"', 'class="sh" ')}</div></body></html>`;

const icon = (size, pad) => `<!doctype html><html><body style="margin:0;background:#1f5e4b"><img src="${svgUrl}" style="display:block;width:${size - pad * 2}px;height:${size - pad * 2}px;margin:${pad}px"></body></html>`;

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
