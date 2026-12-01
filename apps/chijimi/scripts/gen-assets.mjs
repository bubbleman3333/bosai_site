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

const og = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f3f5f9;font-family:'Hiragino Sans','Noto Sans JP',IPAGothic,sans-serif;color:#141a26;display:flex;align-items:center;gap:56px;padding:0 70px;overflow:hidden;position:relative}
body::after{content:'';position:absolute;left:0;right:0;bottom:0;height:18px;background:#2f45c6}
.l{flex:1}.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:46px}.brand img{width:76px;height:76px}
.brand small{font-size:22px;border:2px solid #c3cad8;border-radius:99px;padding:2px 14px;color:#4e586b;font-weight:700}
h1{font-size:60px;line-height:1.25;margin:34px 0 20px;white-space:nowrap}h1 em{font-style:normal;color:#2f45c6}
p{font-size:26px;margin:0;color:#4e586b}
.r{width:380px;display:flex;flex-direction:column;gap:18px}
.card{background:#fff;border-radius:18px;padding:22px 24px;box-shadow:0 24px 50px -24px rgba(0,0,0,.35)}
.card.a{transform:rotate(-2deg)}.card.b{transform:rotate(2deg);margin-left:30px}
.k{font-size:20px;color:#4e586b;font-weight:700}.v{font-size:44px;font-weight:800;line-height:1.2}
.v s{color:#8a93a6;font-size:30px;text-decoration:none}.v b{color:#2f45c6}
.pct{display:inline-block;background:#e2f4e9;color:#137a3f;border-radius:99px;padding:2px 14px;font-size:26px;font-weight:800;margin-left:8px;vertical-align:middle}
.tag{display:inline-block;background:#fff1d6;color:#8a5300;border-radius:8px;padding:2px 10px;font-size:20px;font-weight:700;margin-top:8px}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Chijimi<small>ちぢみ</small></div>
<h1>画像の<em>圧縮・リサイズ</em><br>形式変換</h1><p>200KB 以下・メルカリ・証明写真・HEIC→JPG。<br>画像はアップロードされず、端末の中で処理。</p></div>
<div class="r"><div class="card a"><div class="k">容量</div><div class="v"><s>4.2MB →</s> <b>186KB</b><span class="pct">−96%</span></div></div>
<div class="card b"><div class="k">サイズ・EXIF</div><div class="v">1080×1080</div><span class="tag">位置情報を削除</span></div></div></body></html>`;

const icon = (size, pad) => `<!doctype html><html><body style="margin:0;background:#2f45c6"><img src="${svgUrl}" style="display:block;width:${size - pad * 2}px;height:${size - pad * 2}px;margin:${pad}px"></body></html>`;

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
