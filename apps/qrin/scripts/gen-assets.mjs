// OGP 画像（1200×630）とアプリアイコン（PNG）を public/ に生成する。生成物はリポジトリに入れる。
// 前提: Node 22.18 以降（TypeScript の型を外して読み込む）、Playwright と Chromium（PW_CHROMIUM_PATH、無ければ /opt/pw-browsers/chromium）、日本語フォント
// 使い方: npm run gen:assets
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { prepare, sceneToSvg, DEFAULT_DESIGN } from '../src/lib/render.ts';
import { iconDataUrl } from '../src/lib/icons.ts';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const svg = readFileSync(resolve(root, 'public/favicon.svg'), 'utf8');
const svgUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
const executablePath = process.env.PW_CHROMIUM_PATH || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);

const design = { ...DEFAULT_DESIGN, fg: '#1d5c3a', dot: 'rounded', eye: 'rounded', eyeInner: 'rounded', ecc: 'H', logo: 'icon:wifi', logoSize: 0.24, frame: 'band', frameColor: '#1d5c3a', label: 'スマホで読み取ってください', margin: 3 };
const { scene } = prepare('https://bubbleman3333.github.io/bosai_site/qrin/', design, 1);
const qr = sceneToSvg(scene, { px: 330, logoHref: iconDataUrl('wifi', design.fg) });

const og = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f5f7f1;font-family:'Noto Sans JP',IPAGothic,sans-serif;color:#17211a;display:flex;align-items:center;gap:60px;padding:0 80px;overflow:hidden;position:relative;
background-image:linear-gradient(rgba(29,107,64,.07) 1px,transparent 1px),linear-gradient(90deg,rgba(29,107,64,.07) 1px,transparent 1px);background-size:30px 30px}
body::after{content:'';position:absolute;left:0;right:0;bottom:0;height:16px;background:linear-gradient(90deg,#1d6b40,#b8e06a)}
.l{flex:1}.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:50px}.brand img{width:80px;height:80px}
.brand small{font-size:24px;border:2px solid #cfd9c9;border-radius:99px;padding:2px 16px;color:#4d5a51;font-weight:700}
h1{font-size:60px;line-height:1.25;margin:34px 0 22px}h1 em{font-style:normal;color:#1d6b40}
ul{margin:0;padding:0;list-style:none;display:flex;flex-wrap:wrap;gap:10px;max-width:640px}li{font-size:24px;font-weight:700;background:#fff;border:2px solid #cfd9c9;border-radius:99px;padding:4px 18px}
.r{background:#fff;border-radius:26px;padding:22px;box-shadow:0 24px 50px -24px rgba(0,0,0,.35);transform:rotate(-2deg)}.r svg{display:block}
.ok{margin-top:12px;font-size:22px;font-weight:800;color:#17663a;text-align:center}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Qrin<small>きゅーりん</small></div>
<h1>QR コードを<br><em>作る</em>・<em>読み取る</em></h1><ul><li>URL</li><li>Wi-Fi</li><li>名刺</li><li>LINE</li><li>ロゴ入り</li><li>一括作成</li><li>PDF 印刷</li></ul></div>
<div class="r">${qr}<div class="ok">✓ 読み取り OK</div></div></body></html>`;

const icon = (size, pad) => `<!doctype html><html><body style="margin:0;background:#1d6b40"><img src="${svgUrl}" style="display:block;width:${size - pad * 2}px;height:${size - pad * 2}px;margin:${pad}px"></body></html>`;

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
