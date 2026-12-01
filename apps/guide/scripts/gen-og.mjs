// 記事ごとの OGP 画像（1200×630、public/og/<slug>.png）と、サイト共通の og.png・icon-512.png を生成する。
// 生成物はリポジトリに入れる（ビルドではブラウザを使わない）。記事を足したら `npm run gen:og` を実行する。
// 既にある画像は、タイトルとカテゴリが同じなら作り直さない（public/og/manifest.json で管理）。--force ですべて作り直す。
// 前提: Playwright と Chromium（PW_CHROMIUM_PATH、無ければ /opt/pw-browsers/chromium）と日本語フォント。
import { existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from '@playwright/test';
import { parse } from 'yaml';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const articlesDir = resolve(root, 'content/articles');
const outDir = resolve(root, 'public/og');
const manifestFile = resolve(outDir, 'manifest.json');
const force = process.argv.includes('--force');
const executablePath = process.env.PW_CHROMIUM_PATH || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);

// src/data/categories.ts と同じ名前と色
const CATS = {
  okane: ['お金', '#2d7a32'],
  shigoto: ['仕事の書類', '#8a5a14'],
  bunsho: ['文章', '#3b4fb8'],
  keisan: ['日付の計算', '#1f6fa8'],
  'gazou-pdf': ['画像と PDF', '#b3365f'],
  kurashi: ['暮らし', '#b4471c'],
  desktop: ['パソコン作業', '#5b4a8a'],
};

const svg = readFileSync(resolve(root, 'public/favicon.svg'), 'utf8');
const svgUrl = `data:image/svg+xml;base64,${Buffer.from(svg).toString('base64')}`;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const STYLE = `*{box-sizing:border-box}body{margin:0;width:1200px;height:630px;background:#f6f7f4;font-family:'Hiragino Sans','Noto Sans JP',IPAGothic,sans-serif;color:#16211e;position:relative;overflow:hidden}
.bar{position:absolute;left:0;top:0;bottom:0;width:24px;background:var(--c)}
.in{position:absolute;left:88px;right:80px;top:64px;bottom:64px;display:flex;flex-direction:column}
.cat{display:inline-block;align-self:flex-start;font-size:30px;font-weight:700;color:#fff;background:var(--c);border-radius:99px;padding:6px 26px}
h1{font-size:var(--fs);line-height:1.38;margin:34px 0 0;font-weight:800;letter-spacing:.01em}
h2{font-size:34px;line-height:1.4;margin:18px 0 0;color:#44514c;font-weight:700}
.brand{margin-top:auto;display:flex;align-items:center;gap:16px;font-size:36px;font-weight:800}.brand img{width:64px;height:64px}.brand b{color:#0b6b5b}`;

function articleHtml(title, cat) {
  const [name, color] = CATS[cat] ?? ['ガイド', '#0b6b5b'];
  const [main, sub] = title.split('｜');
  const fs = main.length <= 16 ? 72 : main.length <= 24 ? 64 : 56;
  return `<!doctype html><html><head><meta charset="utf-8"><style>${STYLE}</style></head><body style="--c:${color};--fs:${fs}px"><div class="bar"></div><div class="in">
<span class="cat">${esc(name)}</span><h1>${esc(main)}</h1>${sub ? `<h2>${esc(sub)}</h2>` : ''}
<div class="brand"><img src="${svgUrl}" alt="">Dougubako <b>ガイド</b></div></div></body></html>`;
}

const siteHtml = `<!doctype html><html><head><meta charset="utf-8"><style>${STYLE}</style></head><body style="--c:#0b6b5b;--fs:80px"><div class="bar"></div><div class="in">
<span class="cat">使い方ガイド</span><h1>Dougubako ガイド</h1><h2>計算・書類・画像・PDF の「やり方」を、結論から。<br>読んだら、そのまま無料ツールで。</h2>
<div class="brand"><img src="${svgUrl}" alt="">Dougubako <b>ガイド</b></div></div></body></html>`;

const iconHtml = (size, pad) => `<!doctype html><html><body style="margin:0;background:#f6f7f4"><img src="${svgUrl}" style="display:block;width:${size - pad * 2}px;height:${size - pad * 2}px;margin:${pad}px"></body></html>`;

mkdirSync(outDir, { recursive: true });
const manifest = existsSync(manifestFile) && !force ? JSON.parse(readFileSync(manifestFile, 'utf8')) : {};
const articles = readdirSync(articlesDir)
  .filter((f) => f.endsWith('.md'))
  .map((f) => {
    const src = readFileSync(resolve(articlesDir, f), 'utf8');
    const fm = parse(src.match(/^---\r?\n([\s\S]*?)\r?\n---/)[1]);
    return { slug: f.slice(0, -3), key: `${fm.title}\u0000${fm.category}`, title: String(fm.title), category: String(fm.category) };
  });

const browser = await chromium.launch(executablePath ? { executablePath } : {});
try {
  const shot = async (html, w, h, file) => {
    const page = await browser.newPage({ viewport: { width: w, height: h } });
    await page.setContent(html, { waitUntil: 'load' });
    await page.screenshot({ path: file, type: 'png' });
    await page.close();
  };
  let made = 0;
  for (const a of articles) {
    const file = resolve(outDir, `${a.slug}.png`);
    if (!force && manifest[a.slug] === a.key && existsSync(file)) continue;
    await shot(articleHtml(a.title, a.category), 1200, 630, file);
    manifest[a.slug] = a.key;
    made++;
  }
  // 記事が無くなった画像は消す
  const slugs = new Set(articles.map((a) => a.slug));
  for (const f of readdirSync(outDir).filter((f) => f.endsWith('.png'))) {
    if (!slugs.has(f.slice(0, -4))) {
      unlinkSync(resolve(outDir, f));
      delete manifest[f.slice(0, -4)];
    }
  }
  if (force || !existsSync(resolve(root, 'public/og.png'))) await shot(siteHtml, 1200, 630, resolve(root, 'public/og.png'));
  if (force || !existsSync(resolve(root, 'public/icon-512.png'))) await shot(iconHtml(512, 40), 512, 512, resolve(root, 'public/icon-512.png'));
  writeFileSync(manifestFile, JSON.stringify(Object.fromEntries(Object.entries(manifest).sort()), null, 2) + '\n');
  console.log(`OGP 画像: ${made} 枚を作成（記事 ${articles.length} 本）`);
} finally {
  await browser.close();
}
