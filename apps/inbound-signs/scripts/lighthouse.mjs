// Lighthouse を作成画面と閲覧ページに対して実行し、スコアを表示する（C9）。CI のゲートにはしない。
// 使い方: npm run build && npm run lighthouse
//   SEO を見るときは: VITE_SITE_URL=https://signs.example.com/ VITE_ALLOW_INDEXING=true npm run build && npm run lighthouse
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import LZString from 'lz-string';

const PORT = Number(process.env.LH_PORT || 4180);
const chrome = process.env.PW_CHROMIUM_PATH || (existsSync('/opt/pw-browsers/chromium') ? '/opt/pw-browsers/chromium' : undefined);
const base = `http://localhost:${PORT}/`;

// 閲覧ページ用のサンプル（ワイヤ形式 v2）
const wire = [2, '居酒屋さくら', 'Izakaya Sakura', 0, 0, [['料理', 'Food']], [
  ['醤油ラーメン', 'Shoyu Ramen', 'Soy Sauce Ramen', 900, 2 ** 4 + 2 ** 6 + 2 ** 19, 1, 0],
  ['海老天ぷら', 'Ebi Tempura', 'Shrimp Tempura', 1200, 1 + 2 ** 4 + 2 ** 6, 0, 0],
  ['日本酒', 'Nihonshu', 'Sake', 700, 0, 4, -1],
]];
const viewer = `${base}#m=${LZString.compressToEncodedURIComponent(JSON.stringify(wire))}&l=en`;

const server = spawn(process.execPath, ['scripts/serve-dist.mjs', '--port', String(PORT)], { stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 800));

function run(url, preset) {
  return new Promise((resolve, reject) => {
    const args = ['lighthouse', url, '--output=json', '--quiet', '--only-categories=performance,accessibility,best-practices,seo', `--chrome-flags=--headless --no-sandbox`];
    if (preset === 'desktop') args.push('--preset=desktop');
    const p = spawn('npx', args, { env: { ...process.env, ...(chrome ? { CHROME_PATH: chrome } : {}) } });
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.on('close', (code) => {
      try {
        const r = JSON.parse(out);
        resolve(Object.fromEntries(Object.entries(r.categories).map(([k, v]) => [k, Math.round(v.score * 100)])));
      } catch (e) {
        reject(new Error(`lighthouse failed (${code})`));
      }
    });
  });
}

try {
  const results = {
    '作成画面（デスクトップ）': await run(base + '#/signs', 'desktop'),
    '作成画面（モバイル）': await run(base + '#/signs', 'mobile'),
    '閲覧ページ（モバイル）': await run(viewer, 'mobile'),
  };
  console.table(results);
} finally {
  server.kill();
}
