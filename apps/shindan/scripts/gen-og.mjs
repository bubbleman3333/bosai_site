// OGP 画像（1200×630）を public/og/ に生成する。
//
// 前提: Playwright と Chromium がこの環境にすでに入っていること（package.json の依存には入れていない）。
//   - `require('playwright')` が解決できること（NODE_PATH などでグローバルに入っている想定）
//   - `playwright install` は実行しない
// 手順: vite build → vite preview を起動 → /?og=<id> を開く → canvas.toDataURL() を PNG で保存。
// 使い方: npm run gen:og
import { createRequire } from 'node:module';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build, preview } from 'vite';

const require = createRequire(import.meta.url);
const { chromium } = require('playwright');

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'public/og');
const ids = [
  'default',
  'go-say', 'go-dig', 'go-buy',
  'say-go', 'say-dig', 'say-buy',
  'dig-go', 'dig-say', 'dig-buy',
  'buy-go', 'buy-say', 'buy-dig',
];

// OGP 画像の生成は base='/' で行う（サブパス設定に影響されないように）
process.env.VITE_BASE = '/';
await build({ root, logLevel: 'warn' });
const server = await preview({ root, preview: { port: 4179, strictPort: false }, logLevel: 'warn' });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  mkdirSync(outDir, { recursive: true });
  for (const id of ids) {
    await page.goto(`${url}?og=${id}`);
    await page.waitForFunction(() => window.__ogReady === true, null, { timeout: 15000 });
    const dataUrl = await page.$eval('#og', (c) => c.toDataURL('image/png'));
    const file = resolve(outDir, `${id}.png`);
    writeFileSync(file, Buffer.from(dataUrl.split(',')[1], 'base64'));
    console.log('wrote', file.replace(root + '/', ''));
  }
} finally {
  await browser.close();
  await new Promise((r) => server.httpServer.close(r));
}
