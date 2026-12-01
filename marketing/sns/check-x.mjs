// x-posts.md のコードブロック（投稿本文）を X の重みで数える。上限 280（全角 140 字）。
// 実行: node marketing/sns/check-x.mjs
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
const here = path.dirname(fileURLToPath(import.meta.url));
const md = readFileSync(path.join(here, 'x-posts.md'), 'utf8');
// X の数え方: URL は 23、U+0000-10FF・U+2000-200D・U+2010-201F・U+2032-2037 は 1、それ以外（全角・絵文字など）は 2
const light = (c) => c <= 0x10ff || (c >= 0x2000 && c <= 0x200d) || (c >= 0x2010 && c <= 0x201f) || (c >= 0x2032 && c <= 0x2037);
const weight = (t) => {
  let w = 0;
  const rest = t.replace(/https?:\/\/\S+/g, () => { w += 23; return ''; });
  for (const ch of rest) w += light(ch.codePointAt(0)) ? 1 : 2;
  return w;
};
let bad = 0, n = 0, id = '';
for (const line of md.split('\n')) if (line.startsWith('### ')) id = line.slice(4).split(' ')[0];
const re = /### (\S+)[^\n]*\n(?:[^\n]*\n)*?```\n([\s\S]*?)```/g;
let m;
while ((m = re.exec(md))) {
  n++;
  const w = weight(m[2].trim());
  const ok = w <= 280;
  if (!ok) bad++;
  console.log(`${ok ? 'OK ' : 'NG '} ${String(w).padStart(3)}/280  ${m[1]}`);
}
console.log(`${n} 本中 ${bad} 本が上限超え`);
process.exit(bad ? 1 : 0);
