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
const og = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#fbf7f1;font-family:'Noto Sans CJK JP','Noto Sans JP',IPAGothic,sans-serif;color:#1f1a17;padding:56px 70px;overflow:hidden;position:relative}
body::before{content:'';position:absolute;left:0;right:0;top:0;height:16px;background:linear-gradient(90deg,#b3261e 0 70%,#a07a1e 70%)}
.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:46px}.brand img{width:76px;height:76px}
.brand small{font-size:22px;border:2px solid #a07a1e;border-radius:6px;padding:2px 12px;color:#7d5f14;font-weight:700}
h1{font-family:'Noto Serif CJK JP','Noto Serif JP',serif;font-size:60px;line-height:1.3;margin:26px 0 12px}h1 em{font-style:normal;color:#b3261e}
.sub{font-size:26px;color:#5c534a;margin:0 0 24px;font-weight:700}
.chips{display:flex;flex-wrap:wrap;gap:10px;max-width:620px}.chip{border:2px solid #e2d6c4;background:#fff;border-radius:8px;padding:6px 16px;font-size:24px;font-weight:800}
.card{position:absolute;right:70px;top:120px;width:330px;height:440px;background:#fffdf7;border:2px solid #e2d6c4;border-top:10px solid #b3261e;border-radius:12px;padding:26px 22px;font-family:'Noto Serif CJK JP','Noto Serif JP',serif;writing-mode:vertical-rl;font-size:28px;line-height:1.7;box-shadow:0 20px 40px -24px rgba(80,40,10,.5)}
.card b{color:#b3261e;font-size:40px}.card span{color:#5c534a;font-size:22px}
</style></head><body><div class="brand"><img src="${svgUrl}">Nenga<small>ねんが</small></div>
<h1>年賀状の文面を、<br><em>相手に合わせてすぐ作る。</em></h1>
<p class="sub">マナーのチェックつき・入力は外部に送りません</p>
<div class="chips">${['文例メーカー', '一言・添え書き', 'ビジネス', '年賀状じまい', '喪中はがき', '寒中見舞い', '宛名の縦書き', '干支・お年玉'].map(chip).join('')}</div>
<div class="card"><b>謹賀新年</b><br>旧年中は大変お世話になりました<br>本年もよろしくお願い申し上げます<br><span>令和九年　元旦</span></div></body></html>`;

const icon = (size, pad) => `<!doctype html><html><body style="margin:0;background:#fbf7f1"><img src="${svgUrl}" style="display:block;width:${size - pad * 2}px;height:${size - pad * 2}px;margin:${pad}px"></body></html>`;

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
