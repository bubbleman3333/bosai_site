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
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f3f6f4;font-family:'Hiragino Sans','Noto Sans JP',IPAGothic,sans-serif;color:#13201c;display:flex;align-items:center;gap:48px;padding:0 64px 0 72px;overflow:hidden;position:relative}
body::before{content:'';position:absolute;left:0;right:0;bottom:0;height:20px;background:#0d6b58}
.l{flex:1}.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:46px}.brand img{width:76px;height:76px}
.brand small{font-size:22px;border:2px solid #cfdcd6;border-radius:99px;padding:2px 14px;color:#4a5c56;font-weight:700}
h1{font-size:52px;line-height:1.3;margin:26px 0 22px}h1 em{font-style:normal;color:#0d6b58}
.chips{display:flex;flex-wrap:wrap;gap:10px;max-width:640px}.chips span{font-size:24px;font-weight:700;background:#fff;border:2px solid #cfdcd6;border-radius:99px;padding:4px 16px}
.card{width:400px;background:#fff;border:3px solid #13201c;border-radius:22px;padding:26px;box-shadow:10px 10px 0 #0d6b58}
.pw{font-family:ui-monospace,Menlo,Consolas,monospace;font-size:27px;font-weight:700;background:#eef4f1;border-radius:12px;padding:12px 14px;margin:0 0 12px;letter-spacing:.02em}
.bar{height:16px;border-radius:99px;background:#e3ebe7;overflow:hidden;margin-top:18px}.bar span{display:block;height:100%;width:86%;background:#0d6b58}
.lbl{display:flex;justify-content:space-between;font-size:22px;font-weight:800;margin-top:10px}.lbl b{color:#0d6b58}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Kagi<small>かぎ</small></div>
<h1>強いパスワードを、<br><em>端末の中だけ</em>で。</h1>
<div class="chips"><span>パスワード生成</span><span>強度チェック</span><span>パスフレーズ</span><span>PIN</span><span>UUID・ULID</span><span>SHA-256</span><span>送信なし</span></div></div>
<div class="card"><p class="pw">q7#Vt2mK@x9Lr4Zp</p><p class="pw">sora-ringo-kaze-umi</p><p class="pw">5830 2917</p><div class="bar"><span></span></div><div class="lbl"><span>強さ</span><b>とても強い</b></div></div></body></html>`;

const icon = (size, pad) => `<!doctype html><html><body style="margin:0;background:#0d6b58"><img src="${svgUrl}" style="display:block;width:${size - pad * 2}px;height:${size - pad * 2}px;margin:${pad}px"></body></html>`;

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
