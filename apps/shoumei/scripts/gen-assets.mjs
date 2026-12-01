// OGP 画像（1200×630）とアプリアイコン（PNG）を public/ に生成する。生成物はリポジトリに入れる。
// 前提: Playwright と Chromium（PW_CHROMIUM_PATH、無ければ /opt/pw-browsers/chromium）、日本語フォント
// 使い方: npm run gen:assets
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const svg = readFileSync(resolve(root, 'public/favicon.svg'), 'utf8');
const svgUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
const executablePath = process.env.PW_CHROMIUM_PATH || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);

// 人物写真は使わず、図形のイラストで「L 判に並んだ証明写真」を描く
const person = (w) => `<svg viewBox="0 0 30 40" width="${w}" style="display:block"><rect width="30" height="40" fill="#cfe0ef"/><path d="M2 40c0-8 5-11 13-11s13 3 13 11z" fill="#2b3a55"/><path d="M12 29l3 5 3-5z" fill="#f2f2f2"/><rect x="12.5" y="23" width="5" height="6" fill="#e8b99a"/><ellipse cx="15" cy="17" rx="6" ry="7" fill="#e8b99a"/><path d="M8.6 16a6.4 5 0 0 1 12.8 0z" fill="#2a211c"/></svg>`;
const sheet = `<div class="sheet">${Array.from({ length: 6 }, () => `<div class="ph">${person(92)}</div>`).join('')}</div>`;

const og = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f6f4ef;font-family:'Noto Sans JP',IPAGothic,sans-serif;color:#1b1d22;display:flex;align-items:center;gap:56px;padding:0 72px;overflow:hidden;position:relative}
body::after{content:'';position:absolute;left:0;right:0;bottom:0;height:14px;background:linear-gradient(90deg,#2f4b8f,#f0a530)}
.l{flex:1}.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:48px}.brand img{width:76px;height:76px}
.brand small{font-size:24px;border:2px solid #d8d3c7;border-radius:99px;padding:2px 16px;color:#545864;font-weight:700}
h1{font-size:56px;line-height:1.28;margin:30px 0 22px}h1 em{font-style:normal;color:#2f4b8f}
ul{margin:0;padding:0;list-style:none;display:flex;flex-wrap:wrap;gap:10px;max-width:600px}li{font-size:23px;font-weight:700;background:#fff;border:2px solid #d8d3c7;border-radius:99px;padding:4px 18px}
.sheet{background:#fff;width:430px;height:302px;padding:14px 22px;display:grid;grid-template-columns:repeat(3,92px);gap:10px 30px;justify-content:center;align-content:center;box-shadow:0 24px 50px -24px rgba(0,0,0,.35);transform:rotate(-3deg);border-radius:6px}
.ph{outline:1px dashed #9a9a9a;outline-offset:3px}
.lock{margin-top:18px;font-size:22px;font-weight:700;color:#2f4b8f}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Shoumei<small>しょうめい</small></div>
<h1>証明写真を作って<br><em>L 判</em>に並べて印刷</h1><ul><li>履歴書</li><li>パスポート</li><li>マイナンバー</li><li>運転免許</li><li>背景を白に</li><li>コンビニ印刷</li></ul>
<p class="lock">🔒 写真は外部に送信しません</p></div>${sheet}</body></html>`;

const icon = (size, pad) => `<!doctype html><html><body style="margin:0;background:#2f4b8f"><img src="${svgUrl}" style="display:block;width:${size - pad * 2}px;height:${size - pad * 2}px;margin:${pad}px"></body></html>`;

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
