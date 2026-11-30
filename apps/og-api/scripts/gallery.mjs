// 全テンプレ × 代表文言を out/ に PNG 出力する（目視確認用）
// 使い方: npm run gallery
import { mkdirSync, writeFileSync } from 'node:fs';
import { loadFonts } from '../src/node/fonts.ts';
import { resvgRasterizer } from '../src/node/rasterizer.ts';
import { renderPng } from '../src/core/render.ts';
import { parseParams } from '../src/core/params.ts';
import { TEMPLATES, templateIds } from '../src/core/templates/index.ts';

const CASES = {
  short: { title: 'こんにちは、世界' },
  full: {
    title: 'Next.js 15 と React Server Components で作る、日本語に強いブログの OGP 画像',
    subtitle: '禁則処理・文節改行・自動縮小を URL ひとつで。',
    site: 'kumihan.dev',
    author: '山田 太郎',
    date: '2026年11月30日',
    tag: 'Next.js,組版',
  },
  long: {
    title:
      '吾輩は猫である。名前はまだ無い。どこで生れたかとんと見当がつかぬ。何でも薄暗いじめじめした所でニャーニャー泣いていた事だけは記憶している。吾輩はここで始めて人間というものを見た。しかもあとで聞くとそれは書生という人間中で一番獰悪な種族であったそうだ。',
    site: 'aozora.example',
    date: '2026-11-30',
  },
  kinsoku: {
    title: '「檸檬」と「薔薇」――憂鬱な午後に、ファッションチェックをしよう！（2026年版）',
    subtitle: 'ーー長音・促音・括弧・約物が行頭や行末に来ないことを確認するための文言です。',
    tag: 'テスト',
    author: '組版 太郎',
  },
};

const fonts = loadFonts();
const deps = { fonts, rasterizer: resvgRasterizer };
mkdirSync('out', { recursive: true });
const rows = [];
for (const t of TEMPLATES) {
  for (const [name, q] of Object.entries(CASES)) {
    const p = parseParams({ template: t.id, ...q }, templateIds());
    const r = await renderPng(p, deps, false);
    const file = `${t.id}-${name}.png`;
    writeFileSync(`out/${file}`, r.png);
    rows.push({ file, t: t.id, name, fontSize: r.fontSize, lines: r.lines.length, ms: r.ms });
    console.log(`${file.padEnd(24)} fontSize=${r.fontSize} lines=${r.lines.length} ${r.ms}ms`);
  }
}
// 追加: サイズ違い
for (const size of ['twitter', 'square']) {
  const p = parseParams({ template: 'blog', size, ...CASES.full }, templateIds());
  const r = await renderPng(p, deps, true);
  writeFileSync(`out/blog-full-${size}.png`, r.png);
  rows.push({ file: `blog-full-${size}.png`, t: 'blog', name: `full (${size})`, fontSize: r.fontSize, lines: r.lines.length, ms: r.ms });
}
const html = `<!doctype html><meta charset="utf-8"><title>Kumihan OG gallery</title>
<style>body{background:#111;color:#ddd;font-family:sans-serif;margin:24px}figure{display:inline-block;margin:8px}img{width:480px;border:1px solid #333;display:block}figcaption{font-size:12px}</style>
${rows.map((r) => `<figure><img src="${r.file}"><figcaption>${r.t} / ${r.name} — ${r.fontSize}px × ${r.lines} 行 (${r.ms}ms)</figcaption></figure>`).join('\n')}`;
writeFileSync('out/index.html', html);
console.log(`\n${rows.length} 枚を out/ に出力しました（out/index.html で一覧）`);
