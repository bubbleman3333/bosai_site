// アイコン・OGP 画像を Playwright で描いて public/ に書き出す（npm run gen:assets）。
// 生成物はコミットする。フォントは実行環境のシステムフォント（日本語フォントが必要）。
import { chromium } from 'playwright';
import { readFile, writeFile } from 'node:fs/promises';
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const pub = join(root, 'public');
const svg = await readFile(join(pub, 'icon.svg'), 'utf8');
const executablePath = process.env.PW_CHROMIUM_PATH || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
const browser = await chromium.launch(executablePath ? { executablePath } : {});
const page = await browser.newPage({ deviceScaleFactor: 1 });

async function shot(html, w, h, file) {
  await page.setViewportSize({ width: w, height: h });
  await page.setContent(`<!doctype html><html><head><meta charset="utf-8"><style>html,body{margin:0;width:${w}px;height:${h}px;overflow:hidden}</style></head><body>${html}</body></html>`);
  await page.evaluate(() => document.fonts.ready);
  await writeFile(join(pub, file), await page.screenshot({ type: 'png' }));
  console.log('wrote', file);
}

const icon = (size, pad = 0) =>
  `<div style="width:${size}px;height:${size}px;background:${pad ? '#C8371F' : 'transparent'};display:flex;align-items:center;justify-content:center">
     <div style="width:${size - pad * 2}px;height:${size - pad * 2}px">${svg.replace('<svg ', `<svg width="${size - pad * 2}" height="${size - pad * 2}" `)}</div></div>`;

await shot(icon(192), 192, 192, 'icon-192.png');
await shot(icon(512), 512, 512, 'icon-512.png');
await shot(icon(180), 180, 180, 'apple-touch-icon.png');
// マスカブル: 中央 80% の安全領域に収める
await shot(icon(512, 51), 512, 512, 'icon-maskable-512.png');

const og = `
<div style="width:1200px;height:630px;background:#F7F3E8;font-family:'Hiragino Sans','Noto Sans JP','IPAGothic','WenQuanYi Zen Hei',sans-serif;color:#2B2B2B;display:flex;box-sizing:border-box;padding:56px;gap:48px;align-items:center">
  <div style="width:260px;height:260px;flex:none">${svg.replace('<svg ', '<svg width="260" height="260" ')}</div>
  <div>
    <div style="font-size:64px;font-weight:800;line-height:1.2">多言語掲示物メーカー</div>
    <div style="margin-top:20px;font-size:34px;line-height:1.5">貼り紙とアレルゲン表示つきメニューを<br>日本語・English・中文・한국어 で</div>
    <div style="margin-top:28px;display:flex;gap:12px;font-size:26px">
      <span style="background:#C8371F;color:#FFFDF7;padding:6px 18px;border-radius:999px">QR コード</span>
      <span style="border:2px solid #1F3A5F;color:#1F3A5F;padding:4px 16px;border-radius:999px">印刷 A4／A5</span>
      <span style="border:2px solid #1F3A5F;color:#1F3A5F;padding:4px 16px;border-radius:999px">無料</span>
    </div>
  </div>
</div>`;
await shot(og, 1200, 630, 'og.png');
await browser.close();
