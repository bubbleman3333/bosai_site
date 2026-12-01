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
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f4f1ea;font-family:'Hiragino Sans','Noto Sans JP','WenQuanYi Zen Hei',sans-serif;color:#1b2420;display:flex;align-items:center;gap:56px;padding:0 72px;overflow:hidden;position:relative}
body::before{content:'';position:absolute;inset:0;background-image:linear-gradient(#ddd6c7 1px,transparent 1px),linear-gradient(90deg,#ddd6c7 1px,transparent 1px);background-size:42px 42px;opacity:.55}
.l{flex:1;position:relative}.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:50px}.brand img{width:80px;height:80px;border-radius:18px}
.brand small{font-size:22px;border:2px solid #8f8a7d;border-radius:99px;padding:2px 14px;color:#4d5a54;font-weight:700}
h1{font-size:50px;line-height:1.3;margin:26px 0 16px}h1 em{font-style:normal;color:#a8482a}
p{font-size:25px;margin:0;color:#4d5a54;line-height:1.5}
.card{position:relative;width:450px;background:#fff;border:2px solid #ddd6c7;border-radius:26px;padding:26px 30px;box-shadow:0 10px 30px rgba(27,36,32,.16)}
.card .t{font-size:22px;font-weight:700;color:#4d5a54}.card .n{font-family:ui-monospace,monospace;font-size:64px;font-weight:800;color:#1f5e4f;margin:0 0 6px}
.row{display:flex;justify-content:space-between;font-size:22px;padding:5px 0;border-bottom:1px solid #ebe6da}.row b{font-family:ui-monospace,monospace}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Sumai<small>すまい</small></div>
<h1>家賃・初期費用・<br><em>引っ越しの計算。</em></h1><p>手取りから家賃の目安、物件を総額で比較<br>無料・登録なし・入力は送信しません</p></div>
<div class="card"><div class="t">初期費用（家賃 7 万円）</div><div class="n">¥404,500</div>
<div class="row"><span>敷金・礼金</span><b>¥140,000</b></div><div class="row"><span>仲介手数料</span><b>¥77,000</b></div><div class="row"><span>日割り（12/31日）</span><b>¥29,032</b></div><div class="row"><span>前家賃・保証・保険</span><b>¥158,468</b></div></div></body></html>`;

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
