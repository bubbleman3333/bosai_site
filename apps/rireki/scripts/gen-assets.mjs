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
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f6f5f1;font-family:'Hiragino Sans','Noto Sans JP','IPAGothic','WenQuanYi Zen Hei',sans-serif;color:#1c1f26;display:flex;align-items:center;gap:56px;padding:0 70px;overflow:hidden;position:relative}
body::before{content:'';position:absolute;right:-140px;top:-160px;width:600px;height:600px;border-radius:50%;background:#e4e9f7}
.l{flex:1;position:relative}.brand{display:flex;align-items:center;gap:16px;font-weight:800;font-size:50px}.brand img{width:80px;height:80px;border-radius:18px}
.brand small{font-size:22px;border:2px solid #9aa0ad;border-radius:99px;padding:2px 14px;color:#535a68;font-weight:700}
h1{font-size:52px;line-height:1.3;margin:24px 0 16px}h1 em{font-style:normal;color:#26408b}
p{font-size:25px;margin:0;color:#535a68;line-height:1.55}
.paper{position:relative;width:400px;height:530px;background:#fff;border:1px solid #c9c7bf;box-shadow:0 14px 34px rgba(28,31,38,.2);padding:30px 30px;font-family:'IPAMincho','IPAGothic',serif;transform:rotate(2deg)}
.t{font-size:30px;font-weight:700;letter-spacing:.3em}.ph{position:absolute;right:30px;top:30px;width:78px;height:104px;border:2px dashed #555;display:grid;place-items:center;font-size:13px;color:#555;text-align:center}
.nm{margin-top:20px;width:250px;border:2px solid #000}.nm div{border-bottom:1px solid #000;padding:4px 8px;font-size:14px}.nm div:last-child{border:0;font-size:28px;padding:12px 8px}
.rows{margin-top:26px;border:2px solid #000}.rows div{display:grid;grid-template-columns:54px 34px 1fr;border-bottom:1px solid #000;height:36px;font-size:15px;align-items:center}.rows div:last-child{border:0}.rows span{border-right:1px solid #000;height:100%;display:grid;place-items:center}.rows b{font-weight:400;padding-left:8px}
.ok{position:absolute;left:-30px;bottom:40px;background:#e0703a;color:#fff;font-family:'IPAGothic',sans-serif;font-weight:700;font-size:22px;padding:10px 18px;border-radius:99px;transform:rotate(-4deg)}
</style></head><body><div class="l"><div class="brand"><img src="${svgUrl}">Rireki<small>りれき</small></div>
<h1>履歴書と職務経歴書、<br><em>送信しない</em>で作る。</h1><p>JIS・厚労省の様式／A4・B5／写真の切り抜き<br>学歴の早見表・文例・チェック・印刷と PDF<br>無料・登録なし</p></div>
<div class="paper"><div class="t">履 歴 書</div><div class="ph">写真<br>4×3cm</div><div class="nm"><div>ふりがな　やまだ はなこ</div><div>山田 花子</div></div>
<div class="rows"><div><span>年</span><span>月</span><b style="text-align:center;padding:0">学歴・職歴</b></div><div><span></span><span></span><b style="text-align:center;padding:0">学歴</b></div><div><span>令和2</span><span>4</span><b>○○大学 経済学部 入学</b></div><div><span>令和6</span><span>3</span><b>○○大学 経済学部 卒業</b></div><div><span></span><span></span><b style="text-align:center;padding:0">職歴</b></div><div><span>令和6</span><span>4</span><b>株式会社○○ 入社</b></div><div><span></span><span></span><b style="text-align:right;padding-right:16px">以上</b></div></div>
<div class="ok">✓ 端末の外に出ません</div></div></body></html>`;

const icon = (size) => `<!doctype html><html><body style="margin:0"><img src="${svgUrl}" style="display:block;width:${size}px;height:${size}px"></body></html>`;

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
  await shot(icon(192), 192, 192, 'icon-192.png');
  await shot(icon(512), 512, 512, 'icon-512.png');
  await shot(icon(180), 180, 180, 'apple-touch-icon.png');
} finally {
  await browser.close();
}
