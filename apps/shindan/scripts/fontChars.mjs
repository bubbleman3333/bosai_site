// サイトで使う文字を集める（gen-font.mjs とテストで共用）。依存なし。
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';

function walk(dir) {
  return readdirSync(dir).flatMap((f) => {
    const p = join(dir, f);
    return statSync(p).isDirectory() ? walk(p) : [p];
  });
}

/** フォントに入れる対象の文字か（絵文字・異体字セレクタ・制御文字は除く） */
export function isFontChar(ch) {
  const cp = ch.codePointAt(0);
  if (cp < 0x20) return false;
  if (cp > 0xffff) return false; // 絵文字など
  if (cp >= 0xfe00 && cp <= 0xfe0f) return false; // 異体字セレクタ
  if (cp >= 0xd800 && cp <= 0xdfff) return false;
  return true;
}

/** コメントを除く（画面に出ない文字をフォントに入れないため）。// は直前が空白か行頭のときだけ（URL の // は残す） */
export function stripComments(src) {
  return src
    .replace(/\/\*[\s\S]*?\*\//g, '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/(^|[\s;{}(,])\/\/.*$/gm, '$1');
}

/** 法務ページ（日本語のみ・本文が長い）は別のフォントファイルに分ける。ほかの画面では読みこまれない */
export const LEGAL_FILES = ['src/components/Legal.tsx', 'src/data/legal.ts'];

function charsOf(root, files) {
  const set = new Set();
  for (const f of files) {
    for (const ch of stripComments(readFileSync(join(root, f), 'utf8'))) if (isFontChar(ch)) set.add(ch);
  }
  return set;
}

const sortChars = (set) => [...set].sort((a, b) => a.codePointAt(0) - b.codePointAt(0)).join('');

/**
 * root（apps/shindan）以下の画面・データの文字を集める。
 * core: 法務ページ以外（ASCII の印字可能文字は常に入れる）、legal: 法務ページにだけ出てくる文字
 */
export function collectCharGroups(root) {
  const all = [...walk(join(root, 'src')).filter((f) => /\.(ts|tsx|css)$/.test(f)), join(root, 'index.html')].map((f) =>
    f.slice(root.length + 1).replace(/\\/g, '/'),
  );
  const core = charsOf(root, all.filter((f) => !LEGAL_FILES.includes(f)));
  for (let c = 0x20; c <= 0x7e; c++) core.add(String.fromCharCode(c));
  const legal = charsOf(root, LEGAL_FILES);
  for (const c of core) legal.delete(c);
  return { core: sortChars(core), legal: sortChars(legal) };
}

/** すべて（core + legal） */
export function collectChars(root) {
  const { core, legal } = collectCharGroups(root);
  return sortChars(new Set([...core, ...legal]));
}

/** CSS の unicode-range（連続する文字はまとめる） */
export function unicodeRange(chars) {
  const cps = [...new Set([...chars].map((c) => c.codePointAt(0)))].sort((a, b) => a - b);
  const out = [];
  for (let i = 0; i < cps.length; i++) {
    let j = i;
    while (j + 1 < cps.length && cps[j + 1] === cps[j] + 1) j++;
    const hex = (n) => n.toString(16).toUpperCase();
    out.push(i === j ? `U+${hex(cps[i])}` : `U+${hex(cps[i])}-${hex(cps[j])}`);
    i = j;
  }
  return out.join(', ');
}
