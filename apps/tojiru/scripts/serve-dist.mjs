// dist/ を「静的ファイルだけを返す」サーバーで配信する（GitHub Pages のサブパス配信に寄せた確認用）。
// --prefix /bosai_site/tojiru/ を付けると、そのパスの下に dist/ を置いたものとして配信する。
// - ファイルがあれば返す。ディレクトリは index.html。末尾スラッシュなしのディレクトリは 308 で付け直す
// - 無いパス: dist/404.html があればそれを 404 で返す。無ければ index.html を 200 で返す（SPA フォールバック）
// 依存なし。使い方: node scripts/serve-dist.mjs [--port 4173] [--dir dist] [--prefix /]
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize, resolve, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const arg = (name, def) => {
  const i = args.indexOf(`--${name}`);
  return i >= 0 ? args[i + 1] : def;
};
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const dir = resolve(root, arg('dir', 'dist'));
const port = Number(arg('port', process.env.PORT || 4173));
const prefix = arg('prefix', '/').replace(/\/?$/, '/');

const TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.mjs': 'text/javascript; charset=utf-8',
  '.wasm': 'application/wasm',
  '.pdf': 'application/pdf',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.txt': 'text/plain; charset=utf-8',
  '.xml': 'application/xml; charset=utf-8',
  '.ico': 'image/x-icon',
};

function send(res, status, file) {
  res.writeHead(status, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
  res.end(readFileSync(file));
}

const server = createServer((req, res) => {
  const url = new URL(req.url || '/', 'http://localhost');
  let p;
  try {
    p = decodeURIComponent(url.pathname);
  } catch {
    p = '/';
  }
  if (p + '/' === prefix) {
    res.writeHead(308, { Location: prefix + url.search }).end();
    return;
  }
  if (!p.startsWith(prefix)) {
    res.writeHead(404, { 'Content-Type': 'text/plain' }).end('not found');
    return;
  }
  p = '/' + p.slice(prefix.length);
  const target = normalize(join(dir, p));
  if (!target.startsWith(dir)) {
    res.writeHead(400).end('bad request');
    return;
  }
  if (existsSync(target) && statSync(target).isFile()) return send(res, 200, target);
  if (existsSync(target) && statSync(target).isDirectory()) {
    if (!p.endsWith('/')) {
      res.writeHead(308, { Location: prefix + p.slice(1) + '/' + url.search }).end();
      return;
    }
    const idx = join(target, 'index.html');
    if (existsSync(idx)) return send(res, 200, idx);
  }
  const nf = join(dir, '404.html');
  if (existsSync(nf)) return send(res, 404, nf);
  return send(res, 200, join(dir, 'index.html'));
});

server.listen(port, () => console.log(`serving ${dir} at http://localhost:${port}/`));
