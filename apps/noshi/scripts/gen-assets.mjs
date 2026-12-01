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

const chip = (t) => `<span class="chip">${t}</span>`;
const v = (t, cls = '') => `<div class="v ${cls}">${[...t].map((c) => `<span>${c}</span>`).join('')}</div>`;
const og = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f7f3ec;font-family:'Noto Sans CJK JP','Noto Sans JP',IPAGothic,sans-serif;color:#23201c;padding:56px 70px;overflow:hidden;position:relative}
body::before{content:'';position:absolute;left:0;right:0;top:0;height:14px;background:linear-gradient(90deg,#e9e1d3 0 50%,#9b2335 50% 100%)}
.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:46px;font-family:'Noto Serif CJK JP','Noto Serif JP',serif}.brand img{width:76px;height:76px}
.brand small{font-size:22px;background:#f6e3e3;color:#9b2335;border-radius:999px;padding:2px 14px;font-weight:800;font-family:'Noto Sans CJK JP',sans-serif}
h1{font-size:50px;line-height:1.32;margin:24px 0 10px;max-width:660px;font-family:'Noto Serif CJK JP','Noto Serif JP',serif}h1 em{font-style:normal;color:#9b2335}
.sub{font-size:24px;color:#5d564d;margin:0 0 18px;font-weight:700}
.chips{display:flex;flex-wrap:wrap;gap:10px;max-width:660px}.chip{border:2px solid #ddd3c4;background:#fffdf9;border-radius:999px;padding:6px 18px;font-size:23px;font-weight:800}
.paper{position:absolute;right:70px;top:60px;width:330px;height:510px;background:#fff;box-shadow:0 24px 40px -24px rgba(60,40,20,.6);border:1px solid #e3dccf}
.band{position:absolute;left:0;right:0;top:205px;height:26px;background:repeating-linear-gradient(180deg,transparent 0 3px,#c9c2b6 3px 5px,transparent 5px 6px)}
.band::after{content:'';position:absolute;left:50%;right:0;top:0;bottom:0;background:repeating-linear-gradient(180deg,transparent 0 2px,#c5203a 2px 5px,transparent 5px 6px)}
.knot{position:absolute;left:135px;top:178px;width:60px;height:80px}
.v{position:absolute;left:50%;transform:translateX(-50%);display:flex;flex-direction:column;align-items:center;font-family:'Noto Serif CJK JP','Noto Serif JP',serif;font-weight:700;line-height:1.05}
.v.o{top:40px;font-size:66px}.v.n{top:285px;font-size:40px}
.noshi{position:absolute;right:28px;top:18px;width:34px;height:70px;transform:rotate(-16deg)}
</style></head><body><div class="brand"><img src="${svgUrl}">Noshi<small>のし</small></div>
<h1>ご祝儀・香典の<em>相場と書き方</em>、<br>のし紙の印刷まで。</h1>
<p class="sub">無料・登録不要・入力は外部に送りません</p>
<div class="chips">${['ご祝儀の相場', '香典の相場', '金 壱萬圓也', '表書き', '水引', 'のし紙印刷', '半返し計算'].map(chip).join('')}</div>
<div class="paper"><div class="band"></div>
<svg class="knot" viewBox="0 0 60 80"><path d="M30 40c-6-18-26-16-24-3s16 6 24 3c8 3 22 10 24-3S36 22 30 40M30 40l-12 34M30 40l12 34" fill="none" stroke="#c5203a" stroke-width="5" stroke-linecap="round"/><rect x="26" y="33" width="8" height="14" rx="2" fill="#c5203a"/></svg>
<svg class="noshi" viewBox="0 0 34 70"><polygon points="17,1 33,10 28,69 6,69 1,10" fill="#fff" stroke="#c5203a" stroke-width="2"/><polygon points="17,8 27,14 23,66 11,66 7,14" fill="#c5203a"/><polygon points="17,14 21,19 19,62 15,62 13,19" fill="#f2cf4a"/></svg>
${v('御祝', 'o')}${v('山田太郎', 'n')}</div></body></html>`;

const icon = (size, pad) => `<!doctype html><html><body style="margin:0;background:#f7f3ec"><img src="${svgUrl}" style="display:block;width:${size - pad * 2}px;height:${size - pad * 2}px;margin:${pad}px"></body></html>`;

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
