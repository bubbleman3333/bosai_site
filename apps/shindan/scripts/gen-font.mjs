// Zen Maru Gothic（500・700）を、サイトで使う文字だけに切り出して src/assets/fonts/ に woff2 で保存し、
// src/styles/fonts.css（@font-face）を書き出す。文言を足したら `npm run gen:font`（忘れると tests/fonts.test.ts が落ちる）。
//
// - core: 法務ページ以外の文字（全画面で読まれる）
// - legal: 法務ページにだけ出てくる文字（unicode-range 指定なので、その文字がある法務ページでだけ読まれる）
// 切り出し元: Google Fonts の Zen Maru Gothic（SIL Open Font License 1.1）の TTF。
//   FONT_SRC_DIR に ZenMaruGothic-Medium.ttf / ZenMaruGothic-Bold.ttf があればそれを使い、
//   無ければ github.com/google/fonts から .font-cache/ にダウンロードする（git 管理外）。
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';
import { collectCharGroups, unicodeRange } from './fontChars.mjs';

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const outDir = resolve(root, 'src/assets/fonts');
const srcDir = process.env.FONT_SRC_DIR ? resolve(process.env.FONT_SRC_DIR) : resolve(root, '.font-cache');
const FILES = { 500: 'ZenMaruGothic-Medium.ttf', 700: 'ZenMaruGothic-Bold.ttf' };
const URL_BASE = 'https://raw.githubusercontent.com/google/fonts/main/ofl/zenmarugothic/';

mkdirSync(srcDir, { recursive: true });
mkdirSync(outDir, { recursive: true });

const groups = collectCharGroups(root);
writeFileSync(resolve(outDir, 'charset.txt'), groups.core + '\n');
writeFileSync(resolve(outDir, 'charset-legal.txt'), groups.legal + '\n');
console.log(`charset: core ${[...groups.core].length} 文字 / legal ${[...groups.legal].length} 文字`);

const faces = [];
for (const [weight, name] of Object.entries(FILES)) {
  const src = resolve(srcDir, name);
  if (!existsSync(src)) {
    console.log(`download ${name}`);
    const res = await fetch(URL_BASE + name);
    if (!res.ok) throw new Error(`download failed: ${res.status} ${name}`);
    writeFileSync(src, Buffer.from(await res.arrayBuffer()));
  }
  const buf = readFileSync(src);
  for (const [group, chars] of Object.entries(groups)) {
    if (!chars) continue;
    // noLayoutClosure: 縦書き用などの字形を引きこまない（横書きのみ）
    const out = await subsetFont(buf, chars, { targetFormat: 'woff2', noLayoutClosure: true });
    const file = `zen-maru-gothic-${group}-${weight}.woff2`;
    writeFileSync(resolve(outDir, file), out);
    console.log(`wrote src/assets/fonts/${file} (${(out.length / 1024).toFixed(1)}KB)`);
    faces.push(`@font-face {
  font-family: 'Zen Maru Gothic';
  font-style: normal;
  font-weight: ${weight};
  font-display: swap;
  src: url('../assets/fonts/${file}') format('woff2');
  unicode-range: ${unicodeRange(chars)};
}`);
  }
}

writeFileSync(
  resolve(root, 'src/styles/fonts.css'),
  `/*
 * Zen Maru Gothic（SIL Open Font License 1.1、src/assets/fonts/OFL.txt）
 * サイトで使う文字だけを切り出したもの。このファイルは scripts/gen-font.mjs が生成する（手で編集しない）
 */
${faces.join('\n')}
`,
);
console.log('wrote src/styles/fonts.css');
