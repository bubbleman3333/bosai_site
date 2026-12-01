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
// 右側の見本: 円卓 3 つと架空の名前
const table = (x, y, name, names) => {
  const seats = names.map((n, i) => {
    const a = -Math.PI / 2 + (Math.PI * 2 * i) / names.length + Math.PI / names.length;
    return `<span class="seat" style="left:${x + 70 * Math.cos(a) - 26}px;top:${y + 70 * Math.sin(a) - 26}px">${n}</span>`;
  });
  return `<span class="tbl" style="left:${x - 36}px;top:${y - 36}px">${name}</span>${seats.join('')}`;
};
const og = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f5f3ee;font-family:'Noto Sans CJK JP','Noto Sans JP',sans-serif;color:#1d2320;padding:56px 70px;overflow:hidden;position:relative}
body::before{content:'';position:absolute;left:0;right:0;top:0;height:12px;background:#2f5d50}
.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:46px;font-family:'Noto Serif CJK JP','Noto Serif JP',serif}.brand img{width:76px;height:76px}
.brand small{font-size:22px;background:#f4ead0;color:#7c5f17;border-radius:999px;padding:2px 14px;font-weight:800;font-family:'Noto Sans CJK JP',sans-serif}
h1{font-size:50px;line-height:1.32;margin:26px 0 10px;max-width:640px;font-family:'Noto Serif CJK JP','Noto Serif JP',serif}h1 em{font-style:normal;color:#2f5d50}
.sub{font-size:24px;color:#545c57;margin:0 0 18px;font-weight:700}
.chips{display:flex;flex-wrap:wrap;gap:10px;max-width:620px}.chip{border:2px solid #d8d3c7;background:#fff;border-radius:999px;padding:6px 18px;font-size:23px;font-weight:800}
.venue{position:absolute;right:50px;top:55px;width:440px;height:520px;background:#fff;border-radius:24px;box-shadow:0 24px 40px -24px rgba(30,50,40,.6)}
.tk{position:absolute;left:120px;top:22px;width:200px;height:40px;border:2px solid #7c5f17;background:#f4ead0;color:#7c5f17;border-radius:8px;font-weight:800;font-size:20px;display:flex;align-items:center;justify-content:center}
.tbl{position:absolute;width:72px;height:72px;border-radius:50%;border:2px solid #d8d3c7;display:flex;align-items:center;justify-content:center;font-size:30px;font-weight:800;color:#545c57;font-family:serif}
.seat{position:absolute;width:52px;height:52px;border-radius:50%;border:2px solid #2b5a8c;background:#e3edf8;font-size:17px;font-weight:800;display:flex;align-items:center;justify-content:center}
.b .seat{border-color:#a13a62;background:#f8e5ee}
</style></head><body><div class="brand"><img src="${svgUrl}">Sekiji<small>せきじ</small></div>
<h1>席次表・座席表を<br><em>自動で席決め</em>して印刷。</h1>
<p class="sub">無料・登録不要・入力は外部に送りません</p>
<div class="chips">${['招待客リスト', 'CSV 取り込み', '円卓・長テーブル', '上座から肩書き順', 'A3 二つ折り', '席札', '受付名簿'].map(chip).join('')}</div>
<div class="venue"><span class="tk">高砂</span>
<div>${table(110, 195, 'A', ['青葉', '川辺', '木島', '小松', '柴田', '杉浦'])}</div>
<div class="b">${table(330, 195, 'B', ['日向', '藤森', '星野', '前原', '三上', '村井'])}</div>
<div>${table(110, 400, 'C', ['高瀬', '千早', '角田', '東條', '中洲', '野沢'])}</div>
<div class="b">${table(330, 400, 'D', ['宮園', '森本', '八坂', '結城', '吉川', '若林'])}</div>
</div></body></html>`;

const icon = (size, pad) => `<!doctype html><html><body style="margin:0;background:#f5f3ee"><img src="${svgUrl}" style="display:block;width:${size - pad * 2}px;height:${size - pad * 2}px;margin:${pad}px"></body></html>`;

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
