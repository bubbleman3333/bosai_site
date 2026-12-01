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
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f5f6f8;font-family:'Noto Sans CJK JP','Noto Sans JP',IPAGothic,sans-serif;color:#1a2130;padding:56px 70px;overflow:hidden;position:relative}
body::before{content:'';position:absolute;left:0;right:0;top:0;height:14px;background:#27449c}
.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:46px}.brand img{width:76px;height:76px}
.brand small{font-size:22px;background:#e4eafa;color:#27449c;border-radius:999px;padding:2px 14px;font-weight:800}
h1{font-size:48px;line-height:1.32;margin:22px 0 10px;max-width:640px}h1 em{font-style:normal;color:#27449c}
.sub{font-size:24px;color:#4f5869;margin:0 0 18px;font-weight:700}
.chips{display:flex;flex-wrap:wrap;gap:10px;max-width:640px}.chip{border:2px solid #d9dee8;background:#fff;border-radius:999px;padding:6px 18px;font-size:23px;font-weight:800}
.card{position:absolute;right:64px;top:118px;width:380px;background:#fff;border:2px solid #d9dee8;border-top:10px solid #27449c;border-radius:14px;padding:22px 24px;font-size:25px;line-height:1.75;box-shadow:0 20px 40px -24px rgba(20,30,60,.5)}
.card .ng{color:#a3241b;text-decoration:line-through;text-decoration-thickness:3px}.card .ok{font-weight:800}
.card mark{background:#ffd9d4;color:inherit;text-decoration:underline wavy #a3241b;text-underline-offset:6px}
.card hr{border:0;border-top:2px dashed #d9dee8;margin:12px 0}
.card .t{font-size:18px;color:#4f5869;font-weight:800}
</style></head><body><div class="brand"><img src="${svgUrl}">Keigo<small>けいご</small></div>
<h1>敬語の言い換えと、<br><em>ビジネスメールの文例</em>を、<br>すぐに。</h1>
<p class="sub">チェックつき・無料・入力は外部に送りません</p>
<div class="chips">${['言い換え辞書', '二重敬語チェック', 'お礼メール', 'お詫びメール', '依頼・催促', 'クッション言葉', '時候の挨拶'].map(chip).join('')}</div>
<div class="card"><div class="t">文章チェック</div>部長が<mark>おっしゃられた</mark>とおり<br>→ <span class="ok">おっしゃった</span><hr><div class="t">言い換え</div><span class="ng">了解しました</span><br>→ <span class="ok">承知しました</span></div></body></html>`;

const icon = (size, pad) => `<!doctype html><html><body style="margin:0;background:#f5f6f8"><img src="${svgUrl}" style="display:block;width:${size - pad * 2}px;height:${size - pad * 2}px;margin:${pad}px"></body></html>`;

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
