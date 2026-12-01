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
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f4f7f2;font-family:'Hiragino Sans','Noto Sans JP','WenQuanYi Zen Hei',sans-serif;color:#17221c;display:flex;align-items:center;gap:56px;padding:0 72px;overflow:hidden;position:relative}
body::before{content:'';position:absolute;right:-120px;top:-120px;width:520px;height:520px;border-radius:50%;background:#dcefe5}
.l{flex:1;position:relative}.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:50px}.brand img{width:80px;height:80px;border-radius:18px}
.brand small{font-size:22px;border:2px solid #8c9a90;border-radius:99px;padding:2px 14px;color:#4b5a51;font-weight:700}
h1{font-size:54px;line-height:1.3;margin:26px 0 16px}h1 em{font-style:normal;color:#b5501c}
p{font-size:25px;margin:0;color:#4b5a51;line-height:1.5}
.card{position:relative;width:430px;background:#fff;border:2px solid #d5dfd2;border-radius:28px;padding:24px 26px;box-shadow:0 10px 30px rgba(23,34,28,.18)}
.card h2{margin:0 0 6px;font-size:28px}.bar{height:14px;border-radius:7px;background:#e9efe6;overflow:hidden;margin:4px 0 12px}.bar span{display:block;height:100%;width:62%;background:#1f6b52}
.row{display:flex;align-items:center;gap:14px;font-size:25px;padding:8px 0;border-top:1px solid #e9efe6}.b{width:30px;height:30px;border:3px solid #8c9a90;border-radius:8px;flex:none}.on{background:#1f6b52;border-color:#1f6b52;position:relative}.on::after{content:'';position:absolute;left:8px;top:2px;width:8px;height:15px;border:solid #fff;border-width:0 4px 4px 0;transform:rotate(45deg)}
.row s{color:#5f6d64}.q{margin-left:auto;background:#fbe9dd;border-radius:99px;padding:0 12px;font-size:20px;font-weight:700}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Mochimono<small>もちもの</small></div>
<h1>泊数と人数で、<br><em>数まで入る</em>リスト。</h1><p>旅行・出張・防災・引っ越し・出産入院<br>無料・登録なし・共有と印刷・オフライン対応</p></div>
<div class="card"><h2>🧳 旅行の持ち物</h2><div class="bar"><span></span></div>
<div class="row"><span class="b on"></span><s>財布・身分証</s></div><div class="row"><span class="b on"></span><s>下着</s><span class="q">3枚</span></div>
<div class="row"><span class="b"></span>靴下<span class="q">3足</span></div><div class="row"><span class="b"></span>防寒着（冬）<span class="q">1着</span></div></div></body></html>`;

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
