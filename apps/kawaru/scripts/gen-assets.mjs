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
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f6f4ee;font-family:'Hiragino Sans','Noto Sans JP','IPAGothic','WenQuanYi Zen Hei',sans-serif;color:#1f2433;display:flex;align-items:center;gap:48px;padding:0 70px;overflow:hidden;position:relative}
body::before{content:'';position:absolute;inset:0;background:repeating-linear-gradient(0deg,transparent 0 39px,#e6e1d4 39px 40px);opacity:.7}
.l{flex:1;position:relative}.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:52px}.brand img{width:84px;height:84px;border-radius:18px}
.brand small{font-size:22px;border:2px solid #8a8678;border-radius:99px;padding:2px 14px;color:#4f5568;font-weight:700}
h1{font-size:54px;line-height:1.3;margin:26px 0 14px}h1 em{font-style:normal;color:#2f4bb3}
p{font-size:25px;margin:0;color:#4f5568;line-height:1.55}
.card{position:relative;width:480px;background:#fffdf8;border:2px solid #d9d4c7;border-radius:24px;padding:24px 26px;box-shadow:0 10px 30px rgba(31,36,51,.14);font-size:26px;line-height:1.6;white-space:nowrap}
.row{display:flex;align-items:center;gap:12px;padding:8px 0;border-bottom:1px dashed #d9d4c7}.row:last-child{border:none}
.a{color:#8a1f0b;background:#fbe0da;border-radius:6px;padding:0 6px;text-decoration:line-through}.b{color:#0f5323;background:#d8f0dc;border-radius:6px;padding:0 6px}.ar{color:#2f4bb3;font-weight:800}
.chips{display:flex;flex-wrap:wrap;gap:8px;margin-top:14px}.chips b{font-size:19px;background:#2f4bb3;color:#fff;border-radius:99px;padding:4px 14px}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Kawaru<small>かわる</small></div>
<h1>貼って、押すだけ。<br><em>文字が、かわる。</em></h1><p>全角半角・改行削除・重複削除・一括置換<br>URL エンコード・Base64・文字化けの復元</p></div>
<div class="card"><div class="row"><span class="a">ＡＢＣ１２３</span><span class="ar">→</span><span class="b">ABC123</span></div>
<div class="row"><span class="a">ﾃﾞｰﾀ</span><span class="ar">→</span><span class="b">データ</span></div>
<div class="row"><span class="a">縺薙ｓ縺ｫ縺｡縺ｯ</span><span class="ar">→</span><span class="b">こんにちは</span></div>
<div class="chips"><b>改行削除</b><b>重複削除</b><b>一括置換</b><b>ローマ字</b></div></div></body></html>`;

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
