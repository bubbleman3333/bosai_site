import { spawn } from 'node:child_process';
// OGP 画像（1200×630）・アプリアイコンを public/ に生成する。生成物はリポジトリに入れる。
// 前提: Playwright と Chromium（PW_CHROMIUM_PATH、無ければ /opt/pw-browsers/chromium）。日本語フォント
// 使い方:
//   npm run gen:assets
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const pub = (f) => resolve(root, 'public', f);
const svg = readFileSync(pub('favicon.svg'), 'utf8');
const svgUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
const executablePath = process.env.PW_CHROMIUM_PATH || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);

const og = (bg) => `<!doctype html><html><head><meta charset="utf-8"><style>
*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#0f2a31;font-family:'Hiragino Sans','Noto Sans JP','Noto Sans CJK JP',IPAGothic,sans-serif;color:#fff;overflow:hidden;position:relative}
.bg{position:absolute;inset:0;width:1200px;height:630px;object-fit:cover}.sh{position:absolute;inset:0;background:linear-gradient(90deg,rgba(10,28,33,.93) 0 38%,rgba(10,28,33,0) 74%)}
.l{position:absolute;left:64px;top:56px;width:600px}
.brand{display:flex;align-items:center;gap:16px;font-weight:700;font-size:40px}.brand img{width:68px;height:68px;border-radius:14px}
h1{font-size:62px;line-height:1.35;margin:56px 0 20px}
p{font-size:28px;line-height:1.6;margin:0;color:#cfe6ea}
</style></head><body><img class="bg" src="${bg}"><div class="sh"></div><div class="l"><div class="brand"><img src="${svgUrl}">Genba</div>
<h1>今日も、<br>客先に出社する。</h1><p>SES エンジニアの仕事体験 3D ゲーム<br>無料・ブラウザで遊べる</p></div></body></html>`;

const icon = (size, pad) => `<!doctype html><html><body style="margin:0;background:#0f2a31"><img src="${svgUrl}" style="display:block;width:${size - pad * 2}px;height:${size - pad * 2}px;margin:${pad}px"></body></html>`;

// 実際のゲーム画面を撮る（dist が必要。先に npm run build）
async function gameShot(browser, w, h) {
  const PORT = 4398;
  const srv = spawn('node', ['scripts/serve-dist.mjs', '--port', String(PORT), '--prefix', '/bosai_site/genba/'], { stdio: 'ignore' });
  try {
    await new Promise((r) => setTimeout(r, 900));
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.goto(`http://localhost:${PORT}/bosai_site/genba/`);
    await page.getByTestId('play').click();
    await page.getByRole('button', { name: '出勤する' }).last().click();
    await page.waitForFunction(() => window.__genba3d);
    await page.evaluate(() => {
      const g = window.__genba3d;
      g.adapt = () => {};
      g.level = 0;
      g.resize();
      g.load('office', 'bank', 600);
      g.pos.set(5.2, 1.62, 1.9);
      g.yaw = 0.62;
      g.pitch = -0.1;
      g.setTarget(null, [], []);
      document.querySelectorAll('.gb-3d > :not(canvas)').forEach((e) => (e.style.display = 'none'));
    });
    await page.waitForTimeout(2500);
    const buf = await page.locator('.gb-canvas').screenshot({ type: 'jpeg', quality: 82 });
    await page.close();
    return buf;
  } finally {
    srv.kill();
  }
}

const browser = await chromium.launch({ ...(executablePath ? { executablePath } : {}), args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
try {
  const shot = async (html, w, h, file) => {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.setContent(html, { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    writeFileSync(pub(file), await page.screenshot(file.endsWith('.jpg') ? { type: 'jpeg', quality: 86 } : { type: 'png' }));
    await page.close();
    console.log('wrote public/' + file);
  };
  writeFileSync(pub('poster.jpg'), await gameShot(browser, 1600, 600));
  console.log('wrote public/poster.jpg');
  await shot(og(`data:image/jpeg;base64,${(await gameShot(browser, 1200, 630)).toString('base64')}`), 1200, 630, 'og.jpg');
  await shot(icon(192, 12), 192, 192, 'icon-192.png');
  await shot(icon(512, 40), 512, 512, 'icon-512.png');
  await shot(icon(180, 6), 180, 180, 'apple-touch-icon.png');
} finally {
  await browser.close();
}
