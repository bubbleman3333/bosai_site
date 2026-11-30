// Lighthouse（モバイル設定）でトップ・タイプページ・本人結果を計測し、lighthouse-report/（git 管理外）に保存する。
// 前提: npm run build 済み。Chromium は CHROME_PATH、無ければ /opt/pw-browsers/chromium、無ければ Playwright のものを使う。
// 目標: Performance 90 以上、Accessibility 95 以上、Best Practices 95 以上、SEO 95 以上。下回ると終了コード 1。
// 使い方: npm run build && npm run lighthouse
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import lighthouse from 'lighthouse';
import puppeteer from 'puppeteer-core';
import { chromium } from '@playwright/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'lighthouse-report');
const port = 4181;
const TARGETS = { performance: 90, accessibility: 95, 'best-practices': 95, seo: 95 };

const chromePath =
  process.env.CHROME_PATH || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : chromium.executablePath());

const server = spawn(process.execPath, [resolve(root, 'scripts/serve-dist.mjs'), '--port', String(port)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 600));

const base = `http://localhost:${port}`;
// 本人結果（?me=1）は sessionStorage の結果データが必要。同じタブで先に保存してから、ストレージを消さずに計測する
const RESULT = { typeId: 'dig-say', main: 'dig', sub: 'say', counts: { go: 0, say: 5, dig: 7, buy: 0 }, percents: { go: 0, say: 42, dig: 58, buy: 0 }, answers: [], at: 0 };
const pages = [
  { name: 'top', url: `${base}/` },
  { name: 'type', url: `${base}/t/dig-say/` },
  { name: 'result', url: `${base}/t/dig-say/?me=1`, me: true },
];

const browser = await puppeteer.launch({ executablePath: chromePath, headless: true, args: ['--no-sandbox'] });
const rows = [];
let ok = true;
try {
  mkdirSync(outDir, { recursive: true });
  for (const p of pages) {
    const page = await browser.newPage();
    if (p.me) {
      await page.goto(`${base}/`);
      await page.evaluate((r) => sessionStorage.setItem('shindan:last', JSON.stringify(r)), RESULT);
    }
    const result = await lighthouse(
      p.url,
      {
        output: ['html', 'json'],
        logLevel: 'error',
        onlyCategories: Object.keys(TARGETS),
        formFactor: 'mobile',
        screenEmulation: { mobile: true, width: 360, height: 740, deviceScaleFactor: 2, disabled: false },
        disableStorageReset: !!p.me,
      },
      undefined,
      page,
    );
    const [html, json] = result.report;
    writeFileSync(resolve(outDir, `${p.name}.html`), html);
    writeFileSync(resolve(outDir, `${p.name}.json`), json);
    const cats = result.lhr.categories;
    const row = { page: p.name };
    for (const [k, min] of Object.entries(TARGETS)) {
      const sc = Math.round((cats[k]?.score ?? 0) * 100);
      row[k] = sc;
      if (sc < min) ok = false;
    }
    rows.push(row);
    await page.close();
  }
} finally {
  await browser.close();
  server.kill();
}

console.log('\n| ページ | Performance | Accessibility | Best Practices | SEO |');
console.log('|---|---|---|---|---|');
for (const r of rows) console.log(`| ${r.page} | ${r.performance} | ${r.accessibility} | ${r['best-practices']} | ${r.seo} |`);
console.log(`\n目標: ${Object.entries(TARGETS).map(([k, v]) => `${k} ${v}+`).join(' / ')}  → ${ok ? '達成' : '未達あり'}`);
console.log(`レポート: ${outDir}/`);
process.exit(ok ? 0 : 1);
