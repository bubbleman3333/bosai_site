// OGP 画像（1200×630）とアプリアイコン（PNG）を public/ に、E2E とスクリーンショット用の自作イラスト（実在のペットの写真ではない）を e2e/fixtures/ に生成する。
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

// 自作の犬のイラスト（図形だけで描く）
const dogArt = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 400 300" width="400" height="300">
<rect width="400" height="300" fill="#dcefe7"/><circle cx="330" cy="60" r="30" fill="#ffd98a"/>
<rect y="230" width="400" height="70" fill="#a9d39a"/>
<ellipse cx="215" cy="205" rx="95" ry="55" fill="#e3a868"/>
<rect x="140" y="220" width="22" height="55" rx="10" fill="#e3a868"/><rect x="255" y="220" width="22" height="55" rx="10" fill="#e3a868"/>
<path d="M305 190 q40 -40 30 -70" stroke="#e3a868" stroke-width="16" fill="none" stroke-linecap="round"/>
<ellipse cx="80" cy="120" rx="22" ry="42" fill="#8a5a3c" transform="rotate(20 80 120)"/><ellipse cx="190" cy="120" rx="22" ry="42" fill="#8a5a3c" transform="rotate(-20 190 120)"/>
<circle cx="135" cy="135" r="62" fill="#e3a868"/><ellipse cx="135" cy="165" rx="34" ry="25" fill="#fbf1e2"/>
<circle cx="112" cy="125" r="8" fill="#2b2320"/><circle cx="158" cy="125" r="8" fill="#2b2320"/><ellipse cx="135" cy="152" rx="11" ry="8" fill="#2b2320"/>
<path d="M135 160 v8 q-10 9 -18 2 M135 168 q10 9 18 2" stroke="#2b2320" stroke-width="4" fill="none" stroke-linecap="round"/>
<rect x="95" y="190" width="80" height="12" rx="6" fill="#d23c3c"/><circle cx="135" cy="208" r="7" fill="#ffd24a"/></svg>`;
const dogUrl = `data:image/svg+xml;base64,${Buffer.from(dogArt).toString('base64')}`;

const og = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f6f8f4;font-family:'Hiragino Sans','Noto Sans JP','WenQuanYi Zen Hei',sans-serif;color:#1f2a24;display:flex;align-items:center;gap:52px;padding:0 70px;overflow:hidden;position:relative}
body::before{content:'';position:absolute;inset:0;background:radial-gradient(circle at 92% 12%,#dcefe7 0 180px,transparent 181px),radial-gradient(circle at 4% 96%,#fbe9dc 0 160px,transparent 161px)}
.l{flex:1;position:relative}.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:50px}.brand img{width:80px;height:80px;border-radius:18px}
.brand small{font-size:22px;border:2px solid #8a998f;border-radius:99px;padding:2px 14px;color:#4f5d55;font-weight:700}
h1{font-size:43px;line-height:1.3;margin:24px 0 16px}h1 em{font-style:normal;color:#b5541f}
p{font-size:25px;margin:0;color:#4f5d55;line-height:1.5}
.card{position:relative;width:430px;background:#fff;border-radius:28px;padding:22px;box-shadow:0 10px 30px rgba(31,42,36,.18)}
.card img{width:100%;border-radius:18px;display:block}.row{display:flex;justify-content:space-between;font-size:24px;margin-top:12px}.row b{color:#2f6f5e}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Petto<small>ぺっと</small></div>
<h1>犬・猫の年齢換算と<br><em>ごはんの量、お世話の記録</em></h1><p>無料・登録なし。体重グラフ・ワクチンの次回日<br>迷子チラシの印刷も。データは端末の中だけ</p></div>
<div class="card"><img src="${dogUrl}"><div class="row"><span>3歳（小型犬）</span><b>人間の約28歳</b></div><div class="row"><span>1日のごはん</span><b>約107g</b></div></div></body></html>`;

const icon = (size) => `<!doctype html><html><body style="margin:0"><img src="${svgUrl}" style="display:block;width:${size}px;height:${size}px"></body></html>`;
const art = `<!doctype html><html><body style="margin:0"><img src="${dogUrl}" style="display:block;width:400px;height:300px"></body></html>`;

const browser = await chromium.launch(executablePath ? { executablePath } : {});
try {
  const shot = async (html, w, h, file) => {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.setContent(html, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    writeFileSync(resolve(root, file), await page.screenshot({ type: 'png' }));
    await page.close();
    console.log('wrote ' + file);
  };
  await shot(og, 1200, 630, 'public/og.png');
  await shot(icon(192), 192, 192, 'public/icon-192.png');
  await shot(icon(512), 512, 512, 'public/icon-512.png');
  await shot(icon(180), 180, 180, 'public/apple-touch-icon.png');
  await shot(art, 400, 300, 'e2e/fixtures/pet-illust.png');
} finally {
  await browser.close();
}
