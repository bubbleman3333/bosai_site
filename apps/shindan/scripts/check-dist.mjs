// ビルド成果物（dist/）の検査。依存なしの Node スクリプト。`npm run build` のあとに実行する。
// 失敗したら足りないものを一覧で出して終了コード 1。
// CHECK_SITE_URL=1 のときは example.com が残っていないかも確かめる（本番ビルドの確認用）。
import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { gzipSync } from 'node:zlib';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dist = resolve(root, process.env.DIST_DIR || 'dist');
const errors = [];
const notes = [];
const fail = (m) => errors.push(m);

// ---- 期待するページ一覧 ----
const TYPE_IDS = ['go-say', 'go-dig', 'go-buy', 'say-go', 'say-dig', 'say-buy', 'dig-go', 'dig-say', 'dig-buy', 'buy-go', 'buy-say', 'buy-dig'];
const pairIds = [];
for (let i = 0; i < TYPE_IDS.length; i++) for (let j = i; j < TYPE_IDS.length; j++) pairIds.push(`${TYPE_IDS[i]}_${TYPE_IDS[j]}`);
const LANG_PREFIXES = ['', ...(existsSync(join(dist, 'en')) ? ['en/'] : [])];

// 実装途中の機能（第 2 弾の作業中だけ使う。完成時は空）
const PENDING = new Set(['404', 'robots', 'sitemap', 'headers', 'types', 'pair', 'legal']);
const on = (k) => !PENDING.has(k);

const required = ['index.html'];
if (on('404')) required.push('404.html');
if (on('robots')) required.push('robots.txt');
if (on('sitemap')) required.push('sitemap.xml');
if (on('headers')) required.push('_headers');
for (const p of LANG_PREFIXES) {
  required.push(`${p}index.html`);
  if (on('types')) required.push(`${p}types/index.html`);
  for (const id of TYPE_IDS) required.push(`${p}t/${id}/index.html`);
  if (on('pair')) for (const id of pairIds) required.push(`${p}pair/${id}/index.html`);
}
if (on('legal')) for (const legal of ['terms', 'privacy', 'about']) required.push(`${legal}/index.html`);

const missing = [...new Set(required)].filter((f) => !existsSync(join(dist, f)));
if (missing.length) fail(`ファイルが無い (${missing.length} 件): ${missing.slice(0, 10).join(', ')}${missing.length > 10 ? ' …' : ''}`);

// ---- HTML のメタ情報 ----
const read = (f) => readFileSync(join(dist, f), 'utf8');
const meta = (html, attr, key) => {
  const re = new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`);
  return html.match(re)?.[1];
};
const canonical = (html) => html.match(/<link rel="canonical" href="([^"]*)"/)?.[1];

function pngSize(file) {
  const b = readFileSync(file);
  if (b.subarray(1, 4).toString() !== 'PNG') return null;
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20) };
}

const top = existsSync(join(dist, 'index.html')) ? read('index.html') : '';
const siteRoot = canonical(top); // 例: https://example.com/
if (!siteRoot) fail('index.html に canonical が無い');
const toDistPath = (url) => (siteRoot && url?.startsWith(siteRoot) ? url.slice(siteRoot.length) : null);

function checkOgImage(page, html, size = { width: 1200, height: 630 }) {
  const img = meta(html, 'property', 'og:image');
  const rel = toDistPath(img);
  if (!rel) return fail(`${page}: og:image が絶対 URL でないか、サイトの URL と合わない (${img})`);
  const file = join(dist, rel);
  if (!existsSync(file)) return fail(`${page}: og:image のファイルが無い (${rel})`);
  const s = pngSize(file);
  if (!s || s.width !== size.width || s.height !== size.height) fail(`${page}: og:image が ${size.width}×${size.height} の PNG でない (${rel}: ${JSON.stringify(s)})`);
}

for (const p of LANG_PREFIXES) {
  for (const id of TYPE_IDS) {
    const f = `${p}t/${id}/index.html`;
    if (!existsSync(join(dist, f))) continue;
    const html = read(f);
    const ogUrl = meta(html, 'property', 'og:url');
    const can = canonical(html);
    const title = html.match(/<title>([^<]*)<\/title>/)?.[1];
    if (!title) fail(`${f}: title が無い`);
    if (meta(html, 'property', 'og:title') !== title) fail(`${f}: og:title と title が一致しない`);
    if (!ogUrl || ogUrl !== can) fail(`${f}: og:url と canonical が一致しない (${ogUrl} / ${can})`);
    if (toDistPath(ogUrl) !== `${p}t/${id}/`) fail(`${f}: og:url がこのページを指していない (${ogUrl})`);
    if (meta(html, 'name', 'twitter:card') !== 'summary_large_image') fail(`${f}: twitter:card が無い`);
    checkOgImage(f, html);
  }
  if (existsSync(join(dist, `${p}index.html`))) checkOgImage(`${p}index.html`, read(`${p}index.html`));
}

// ---- 相性ページ: noindex ----
for (const p of LANG_PREFIXES) {
  const f = `${p}pair/${pairIds[0]}/index.html`;
  if (existsSync(join(dist, f)) && !read(f).includes('<meta name="robots" content="noindex,follow"')) fail(`${f}: noindex が無い`);
}
if (existsSync(join(dist, '404.html')) && !read('404.html').includes('<meta name="robots" content="noindex"')) fail('404.html: noindex が無い');

// ---- sitemap / robots ----
if (existsSync(join(dist, 'sitemap.xml'))) {
  const xml = read('sitemap.xml');
  const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
  const alts = [...xml.matchAll(/<xhtml:link [^>]*href="([^"]+)"/g)].map((m) => m[1]);
  if (!locs.length) fail('sitemap.xml に URL が無い');
  for (const u of [...locs, ...alts]) {
    const rel = toDistPath(u);
    if (rel === null) {
      fail(`sitemap: サイトの URL と合わない (${u})`);
      continue;
    }
    const file = rel === '' || rel.endsWith('/') ? join(dist, rel, 'index.html') : join(dist, rel);
    if (!existsSync(file)) fail(`sitemap: 対応するファイルが無い (${u})`);
    if (/\/pair\//.test(u)) fail(`sitemap: 相性ページが入っている (${u})`);
    if (/404/.test(u) || /me=1/.test(u)) fail(`sitemap: 入れてはいけない URL (${u})`);
  }
  notes.push(`sitemap: ${locs.length} URL`);
}
if (existsSync(join(dist, 'robots.txt'))) {
  const robots = read('robots.txt');
  const sm = robots.match(/^Sitemap: (.+)$/m)?.[1];
  if (!sm || sm !== `${siteRoot}sitemap.xml`) fail(`robots.txt の Sitemap 行が絶対 URL の sitemap を指していない (${sm})`);
}

// ---- 本番ビルドの確認: example.com が残っていない ----
function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}
const files = existsSync(dist) ? walk(dist) : [];
if (process.env.CHECK_SITE_URL === '1') {
  const left = files.filter((f) => /\.(html|xml|txt|js|css|json)$/.test(f) && readFileSync(f, 'utf8').includes('example.com'));
  if (left.length) fail(`example.com が残っている: ${left.map((f) => relative(dist, f)).slice(0, 10).join(', ')}`);
}

// ---- 初回表示の転送サイズ（gzip 後）----
// index.html が読みこむ JS・CSS と、トップ表示に使うフォント（woff2）の合計
if (top) {
  const assets = [...top.matchAll(/(?:src|href)="[^"]*?(assets\/[^"]+\.(?:js|css))"/g)].map((m) => m[1]);
  let total = gzipSync(Buffer.from(top)).length;
  const rows = [['index.html', total]];
  for (const a of new Set(assets)) {
    const b = readFileSync(join(dist, a));
    const g = gzipSync(b).length;
    rows.push([a, g]);
    total += g;
  }
  const fonts = files.filter((f) => f.endsWith('.woff2') && /assets\//.test(f));
  const fontBytes = fonts.reduce((s, f) => s + statSync(f).size, 0);
  rows.push([`fonts (woff2 ×${fonts.length}、unicode-range 分割なら一部だけ読まれる)`, fontBytes]);
  notes.push(`初回表示の転送サイズ (gzip): HTML+JS+CSS ${(total / 1024).toFixed(1)}KB / フォント ${(fontBytes / 1024).toFixed(1)}KB / 合計 ${((total + fontBytes) / 1024).toFixed(1)}KB`);
  const LIMIT = 300 * 1024;
  if (process.env.CHECK_SIZE !== '0' && total + fontBytes > LIMIT && fonts.length <= 4) fail(`初回表示の転送サイズが 300KB を超えている (${((total + fontBytes) / 1024).toFixed(1)}KB)`);
}

for (const n of notes) console.log(`ℹ ${n}`);
if (errors.length) {
  console.error(`\n✗ check:dist 失敗 (${errors.length} 件)`);
  for (const e of errors) console.error(`  - ${e}`);
  process.exit(1);
}
console.log(`✓ check:dist 合格 (${files.length} ファイル)`);
