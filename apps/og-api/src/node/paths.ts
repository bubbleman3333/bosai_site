import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/**
 * アプリのルート（apps/og-api）。src/node/*.ts からも、バンドル後の dist/server.js からも同じ場所を指す。
 * APP_ROOT で上書き可。
 */
export function appRoot(): string {
  if (process.env.APP_ROOT) return resolve(process.env.APP_ROOT);
  const here = dirname(fileURLToPath(import.meta.url));
  // バンドル後は dist/、開発時は src/node/
  return here.endsWith('/dist') || here.endsWith('\\dist') ? resolve(here, '..') : resolve(here, '../..');
}
