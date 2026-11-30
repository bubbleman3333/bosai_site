import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { dirname, extname, join, normalize, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import type { AssetLoader } from '../types';

const require = createRequire(import.meta.url);
const PUBLIC = resolve(dirname(fileURLToPath(import.meta.url)), '../../public');

const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.json': 'application/json; charset=utf-8',
};

/** LP 用 Web フォント: /assets/fonts/<pkg>/... → node_modules/@fontsource/<pkg>/...（CSS と woff2 のみ） */
const FONT_PKGS = new Set(['noto-sans-jp', 'jetbrains-mono']);

function safeJoin(root: string, rel: string): string | null {
  const p = normalize(join(root, rel));
  return p.startsWith(root + '/') || p === root ? p : null;
}

export const nodeAssets: AssetLoader = async (path) => {
  let file: string | null;
  const m = path.match(/^assets\/fonts\/([a-z0-9-]+)\/(.+)$/);
  if (m) {
    if (!FONT_PKGS.has(m[1]) || !/\.(css|woff2)$/.test(m[2])) return null;
    const root = dirname(require.resolve(`@fontsource/${m[1]}/package.json`));
    file = safeJoin(root, m[2]);
  } else {
    file = safeJoin(PUBLIC, path);
  }
  if (!file) return null;
  try {
    const body = await readFile(file);
    return { body: new Uint8Array(body), type: TYPES[extname(file)] ?? 'application/octet-stream' };
  } catch {
    return null;
  }
};
