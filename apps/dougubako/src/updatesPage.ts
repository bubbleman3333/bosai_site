/**
 * 更新情報ページ（/tools/updates/）。ビルド時に静的 HTML として書き出す。
 * 開くと、ブラウザ側（main.tsx）で「ここまで見た」を localStorage に残し、各ツールの NEW 表示が消える。
 */
import { TOOLS } from './data/tools.ts';
import { UPDATES, type Update } from './data/updates.ts';
import type { Page, SiteOpts } from './site.ts';

export const UPDATES_PAGE: Page = {
  id: 'updates',
  kind: 'updates',
  path: 'updates/',
  title: '更新情報｜Dougubako（どうぐばこ）',
  description: 'Dougubako（どうぐばこ）と各ツール（文字数カウント・日付計算・お金の計算・画像圧縮・QR コード・PDF・請求書など）の新機能と更新のお知らせです。',
};

const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

const jpDate = (d: string) => {
  const [y, m, day] = d.split('-').map(Number);
  return `${y} 年 ${m} 月 ${day} 日`;
};

function toolLink(u: Update, o: SiteOpts): string {
  if (u.tool === 'all') return '<span class="upd-tool">すべての Web ツール</span>';
  if (u.tool === 'tools') return `<a class="upd-tool" href="${o.base}">Dougubako（このページ）</a>`;
  const t = TOOLS.find((x) => x.id === u.tool);
  if (!t) return '';
  const href = t.kind === 'desktop' ? `${o.base}desktop/#${t.id}` : `${o.appsRoot}${t.id}/`;
  return `<a class="upd-tool" href="${esc(href)}">${esc(t.name)}</a>`;
}

export function updatesBody(o: SiteOpts): string {
  const dates = [...new Set(UPDATES.map((u) => u.date))].sort().reverse();
  const groups = dates
    .map((d) => {
      const items = UPDATES.filter((u) => u.date === d)
        .map((u) => `<li class="upd-item"><h3>${esc(u.title)}</h3><p class="upd-meta">${toolLink(u, o)}</p><p>${esc(u.text)}</p></li>`)
        .join('');
      return `<section class="upd-day" aria-labelledby="upd-${d}"><h2 id="upd-${d}"><time datetime="${d}">${jpDate(d)}</time></h2><ul class="upd-list">${items}</ul></section>`;
    })
    .join('\n');
  return `<nav class="crumbs" aria-label="パンくずリスト"><ol><li><a href="${o.base}">Dougubako</a></li><li><span aria-current="page">更新情報</span></li></ol></nav>
<article class="legal updates" data-latest="${esc(dates[0] ?? '')}">
  <h1 id="hero-h">更新情報</h1>
  <p class="lead">各ツールの新しい機能と更新のお知らせです。このページを開くと、各ツールの「更新情報」に付く NEW の表示が消えます（記録はこの端末のブラウザにだけ保存し、外部には送りません）。</p>
  ${groups}
</article>`;
}
