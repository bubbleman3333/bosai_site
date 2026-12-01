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

const clock = (() => {
  let t = '';
  for (let i = 0; i < 60; i++) {
    const a = ((i * 6 - 90) * Math.PI) / 180, big = i % 5 === 0;
    t += `<line x1="${50 + 46 * Math.cos(a)}" y1="${50 + 46 * Math.sin(a)}" x2="${50 + (big ? 41 : 44) * Math.cos(a)}" y2="${50 + (big ? 41 : 44) * Math.sin(a)}" stroke="#222" stroke-width="${big ? 1.4 : 0.6}"/>`;
  }
  for (let i = 1; i <= 12; i++) {
    const a = ((i * 30 - 90) * Math.PI) / 180;
    t += `<text x="${50 + 35 * Math.cos(a)}" y="${50 + 35 * Math.sin(a)}" text-anchor="middle" dominant-baseline="central" font-size="9" font-weight="700">${i}</text>`;
  }
  const h = ((3 * 30 + 15 - 90) * Math.PI) / 180, m = ((30 * 6 - 90) * Math.PI) / 180;
  return `<svg viewBox="0 0 100 100" width="150" height="150"><circle cx="50" cy="50" r="48" fill="#fff" stroke="#222" stroke-width="2"/>${t}<line x1="50" y1="50" x2="${50 + 25 * Math.cos(h)}" y2="${50 + 25 * Math.sin(h)}" stroke="#222" stroke-width="4" stroke-linecap="round"/><line x1="50" y1="50" x2="${50 + 37 * Math.cos(m)}" y2="${50 + 37 * Math.sin(m)}" stroke="#c2410c" stroke-width="2.4" stroke-linecap="round"/><circle cx="50" cy="50" r="3"/></svg>`;
})();

const rows = [['8 + 7 =', '15'], ['13 − 6 =', '7'], ['7 × 8 =', '56'], ['26 ÷ 4 =', '6 あまり 2'], ['<span class="f"><i>1</i><i>2</i></span> + <span class="f"><i>1</i><i>3</i></span> =', '<span class="f r"><i>5</i><i>6</i></span>']];
const og = `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#fbf8f1;font-family:'BIZ UDPGothic','Hiragino Sans','Noto Sans JP',IPAGothic,sans-serif;color:#1f2a3d;display:flex;align-items:center;gap:36px;padding:0 56px 0 70px;overflow:hidden;position:relative}
body::before{content:'';position:absolute;left:0;right:0;bottom:0;height:18px;background:#1f2a3d}
.l{flex:1}.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:46px}.brand img{width:76px;height:76px}
.brand small{font-size:22px;border:2px solid #ddd5c4;border-radius:99px;padding:2px 14px;color:#555e6e;font-weight:700}
h1{font-size:44px;line-height:1.35;margin:24px 0 20px;white-space:nowrap}h1 em{font-style:normal;color:#b4430b}
.chips{display:flex;flex-wrap:wrap;gap:10px;max-width:600px}.chips span{font-size:23px;font-weight:700;background:#fff;border:2px solid #ddd5c4;border-radius:99px;padding:3px 15px}
.sheet{width:420px;height:520px;background:#fff;border-radius:10px;box-shadow:0 10px 30px rgb(31 42 61/.18);padding:26px 30px;transform:rotate(2.5deg);position:relative}
.sheet h2{margin:0 0 10px;font-size:26px;border-bottom:3px solid #111;padding-bottom:6px}
.q{display:flex;align-items:center;gap:12px;font-size:28px;height:62px;border-bottom:1px dashed #ccc}.q b{font-size:18px;color:#555;width:34px}
.ans{color:#c1121f;font-weight:800;border:2px solid #222;border-radius:5px;padding:0 10px;min-width:60px;text-align:center}
.f{display:inline-flex;flex-direction:column;align-items:center;font-size:20px;line-height:1.05;vertical-align:middle}.f i{font-style:normal;padding:0 4px}.f i:first-child{border-bottom:2px solid currentColor}
.clk{position:absolute;right:-40px;bottom:-30px;background:#fff;border-radius:50%;box-shadow:0 6px 20px rgb(31 42 61/.2)}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Drill<small>どりる</small></div>
<h1>計算ドリル・プリントを<br><em>無料でつくって印刷</em>。</h1>
<div class="chips"><span>たし算・ひき算</span><span>九九</span><span>わり算</span><span>筆算</span><span>分数・小数</span><span>時計</span><span>お金</span><span>漢字マス</span></div></div>
<div class="sheet"><h2>けいさん　<span style="font-size:18px;color:#c1121f">こたえ</span></h2>${rows.map((r, i) => `<div class="q"><b>(${i + 1})</b>${r[0]} <span class="ans">${r[1]}</span></div>`).join('')}<div class="clk">${clock}</div></div></body></html>`;

const icon = (size, pad) => `<!doctype html><html><body style="margin:0;background:#1f2a3d"><img src="${svgUrl}" style="display:block;width:${size - pad * 2}px;height:${size - pad * 2}px;margin:${pad}px"></body></html>`;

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
