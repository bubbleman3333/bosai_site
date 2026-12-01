// dist/ を配信する小さな静的サーバー。Cloudflare Pages と同じく dist/_headers を解釈してヘッダーを付ける。
// vite preview は _headers を読まないので、E2E（CSP つき）と Lighthouse はこれを使う。
// 使い方: node scripts/serve-dist.mjs [--port 4173]
import { createServer } from 'node:http';
import { readFile, stat } from 'node:fs/promises';
import { extname, join, normalize, sep } from 'node:path';
import { headersFor, parseHeaders } from './lib/static.mjs';

const root = join(process.cwd(), 'dist');
const port = Number(process.argv[process.argv.indexOf('--port') + 1] || process.env.PORT || 4173);
const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
  '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png',
  '.txt': 'text/plain; charset=utf-8', '.xml': 'application/xml; charset=utf-8', '.ico': 'image/x-icon',
};
let rules = [];
try {
  rules = parseHeaders(await readFile(join(root, '_headers'), 'utf8'));
} catch {
  console.warn('serve-dist: dist/_headers がありません（ヘッダーなしで配信）');
}

createServer(async (req, res) => {
  try {
    const path = decodeURIComponent(new URL(req.url ?? '/', 'http://x').pathname);
    const file = normalize(join(root, path === '/' || path.endsWith('/') ? `${path}index.html` : path));
    if (!file.startsWith(root + sep)) throw new Error('outside');
    const st = await stat(file);
    if (!st.isFile()) throw new Error('not file');
    const body = await readFile(file);
    res.writeHead(200, { 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', ...headersFor(rules, path) });
    res.end(req.method === 'HEAD' ? undefined : body);
  } catch {
    res.writeHead(404, { 'Content-Type': 'text/plain; charset=utf-8', ...headersFor(rules, '/404') });
    res.end('Not Found');
  }
}).listen(port, () => console.log(`serve-dist: http://localhost:${port}/`));
