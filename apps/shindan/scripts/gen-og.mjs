// OGP 画像（1200×630）を public/og/ に生成する。
//
// 前提: Playwright と Chromium がこの環境にすでに入っていること（package.json の devDependencies の @playwright/test）。
//   - Chromium: 環境変数 PW_CHROMIUM_PATH、無ければ /opt/pw-browsers/chromium があればそれを使う
//   - この実行環境では `playwright install` は実行しない
// 手順: vite build → dist を静的配信 → /<prefix>?og=<id> を開く → canvas.toDataURL() を PNG で保存。
// 対象: src/quizzes/index.ts に登録された全診断 × 言語の default / pair / 各タイプ。
// 使い方: npm run gen:og
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { build } from 'vite';
import { chromium } from '@playwright/test';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');

// 生成は base='/' で行う（サブパス設定に影響されないように）
process.env.VITE_BASE = '/';
await build({ root, logLevel: 'warn' });

// 登録一覧（ビルド済みの静的ページから集める: dist/<prefix>t/<id>/ がある prefix）
const { QUIZZES, ogDir, quizPrefix } = await import(resolve(root, 'src/quizzes/index.ts')).catch(() => ({}));
let jobs;
if (QUIZZES) {
  jobs = QUIZZES.flatMap((def) => ['default', 'pair', ...def.types.map((t) => t.id)].map((id) => ({ prefix: quizPrefix(def), dir: ogDir(def), id })));
} else {
  throw new Error('src/quizzes/index.ts を読みこめませんでした（Node 22.6 以上の TypeScript 実行が必要）');
}

const port = 4179;
const server = spawn(process.execPath, [resolve(root, 'scripts/serve-dist.mjs'), '--port', String(port)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 600));

const executablePath = process.env.PW_CHROMIUM_PATH || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
const browser = await chromium.launch(executablePath ? { executablePath } : {});
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  for (const { prefix, dir, id } of jobs) {
    await page.goto(`http://localhost:${port}/${prefix}?og=${id}`);
    await page.waitForFunction(() => window.__ogReady === true, null, { timeout: 15000 });
    const dataUrl = await page.$eval('#og', (c) => c.toDataURL('image/png'));
    const file = resolve(root, 'public', dir, `${id}.png`);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
    console.log('wrote', file.replace(root + '/', ''));
  }
} finally {
  await browser.close();
  server.kill();
}
