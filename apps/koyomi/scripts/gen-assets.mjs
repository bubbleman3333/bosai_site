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
const cells = Array.from({ length: 42 }, (_, i) => {
  const d = i - 4;
  const cls = i % 7 === 0 ? 'sun' : i % 7 === 6 ? 'sat' : '';
  return `<span class="${cls}">${d > 0 && d <= 31 ? d : ''}</span>`;
}).join('');
const og = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f6f4ee;font-family:'Noto Sans CJK JP','Noto Sans JP',IPAGothic,sans-serif;color:#1d2430;padding:60px 70px;overflow:hidden;position:relative}
.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:46px}.brand img{width:72px;height:72px}
.brand small{font-size:22px;border:2px solid #22324a;border-radius:6px;padding:2px 12px;color:#22324a;font-weight:700}
h1{font-size:52px;line-height:1.3;margin:28px 0 14px}h1 em{font-style:normal;color:#b23a25}
.sub{font-size:26px;color:#5b6270;margin:0 0 22px;font-weight:700}
.chips{display:flex;flex-wrap:wrap;gap:10px;max-width:600px}.chip{border:2px solid #d9d4c8;background:#fff;border-radius:8px;padding:6px 16px;font-size:24px;font-weight:800}
.cal{position:absolute;right:70px;top:96px;width:400px;height:450px;background:#fff;border-radius:10px;box-shadow:0 24px 50px -26px rgba(34,50,74,.6);padding:22px;border-top:12px solid #22324a}
.cal h2{margin:0 0 8px;color:#22324a;font-size:64px;line-height:1}.cal h2 small{font-size:22px;letter-spacing:.2em;margin-left:10px}
.g{display:grid;grid-template-columns:repeat(7,1fr);border-top:1px solid #aaa;border-left:1px solid #aaa}.g span{height:50px;border-right:1px solid #aaa;border-bottom:1px solid #aaa;font-weight:800;font-size:18px;padding:3px 5px}
.g .sun{color:#c0262d;background:#fff0f0}.g .sat{color:#1d4ed8;background:#eef3ff}
</style></head><body><div class="brand"><img src="${svgUrl}">Koyomi<small>こよみ</small></div>
<h1>書き込めるカレンダーを、<br><em>作ってすぐ印刷。</em></h1>
<p class="sub">2026〜2028 年・祝日と六曜入り・無料</p>
<div class="chips">${['年間', '月間', '週間', '卓上', '手帳リフィル', 'ゴミ出し', 'A4・A3', 'ICS'].map(chip).join('')}</div>
<div class="cal"><h2>1<small>JANUARY 2027</small></h2><div class="g">${cells}</div></div></body></html>`;

const icon = (size, pad) => `<!doctype html><html><body style="margin:0;background:#f6f4ee"><img src="${svgUrl}" style="display:block;width:${size - pad * 2}px;height:${size - pad * 2}px;margin:${pad}px"></body></html>`;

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
