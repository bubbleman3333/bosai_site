// 公開前チェック。満たさない項目があれば一覧を出して非 0 で終了する（C8）。
// 使い方: VITE_SITE_URL=https://... npm run build && npm run check:release
import { loadEnv } from 'vite';
import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { checkRelease } from './lib/release.mjs';

const cwd = process.cwd();
const env = { ...loadEnv(process.env.MODE || 'production', cwd, 'VITE_') };
let distFiles = [];
try {
  distFiles = await readdir(join(cwd, 'dist'));
} catch {
  /* dist なし → エラーとして列挙される */
}
const legal = {};
for (const f of await readdir(join(cwd, 'public', 'legal'))) {
  if (f.endsWith('.html')) legal[f] = await readFile(join(cwd, 'public', 'legal', f), 'utf8');
}
const dicts = {};
for (const f of await readdir(join(cwd, 'src', 'i18n'))) {
  if (f.endsWith('.json')) dicts[f.replace('.json', '')] = JSON.parse(await readFile(join(cwd, 'src', 'i18n', f), 'utf8'));
}

const { errors, warnings } = checkRelease({ env, distFiles, legal, dicts });
for (const w of warnings) console.warn(`警告: ${w}`);
for (const e of errors) console.error(`NG: ${e}`);
if (errors.length) {
  console.error(`\n公開前チェック: ${errors.length} 件の未対応があります。DEPLOY.md の「公開前チェックリスト」を確認してください。`);
  process.exit(1);
}
console.log('公開前チェック: OK');
