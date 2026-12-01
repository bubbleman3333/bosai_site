/**
 * 「ほかの無料ツール」へのリンク（全ツールの入口 Dougubako と、関連の深いツール）。
 * フッターと、ページ下部の説明の最後に出す。外部への通信は増やさない（同じサイト内のリンクだけ）。
 * リンク先は <アプリの置き場所><id>/。置き場所はビルド時の VITE_APPS_ROOT（既定 /bosai_site/）。
 */
export type OtherTool = { id: string; label: string; name: string; desc: string };

export const DEFAULT_APPS_ROOT = '/bosai_site/';
/** 全ツールの入口（Dougubako）のディレクトリ */
export const HUB_DIR = 'tools/';

// label は apps/dougubako/src/data/tools.ts の label と同じ文字
export const OTHER_TOOLS: OtherTool[] = [
  { id: 'mojikazoe', label: '文字数カウント＆文章チェック', name: 'Mojikazoe', desc: '志望動機・自己 PR の文字数を数え、ら抜き言葉や長すぎる文もチェック' },
  { id: 'hizuke', label: '日付・年齢・和暦の計算', name: 'Hizuke', desc: '年齢・学年、和暦⇔西暦、入社日まで何日の計算' },
  { id: 'chijimi', label: '画像の圧縮・変換', name: 'Chijimi', desc: '証明写真の画像を小さくして、メールや応募フォームに添付しやすく' },
];
const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/** VITE_APPS_ROOT をそろえる（先頭と末尾に /、空なら既定） */
export function normalizeAppsRoot(raw?: string): string {
  const v = (raw ?? '').trim();
  if (!v) return DEFAULT_APPS_ROOT;
  return `/${v.replace(/^\/+|\/+$/g, '')}/`.replace(/^\/\/$/, '/');
}

const links = (root: string) =>
  [`<li><a href="${esc(root + HUB_DIR)}">すべての無料ツール（Dougubako）</a></li>`, ...OTHER_TOOLS.map((t) => `<li><a href="${esc(root + t.id + '/')}">${esc(t.label)}</a></li>`)].join('');

/** フッター用（1 行のリンクの並び） */
export function otherToolsFooterHtml(appsRoot: string = DEFAULT_APPS_ROOT): string {
  return `<nav class="other-tools" aria-label="ほかの無料ツール（フッター）"><p class="other-tools-h">ほかの無料ツール</p><ul>${links(appsRoot)}</ul></nav>`;
}

/** ページ下部用（説明つき） */
export function otherToolsSectionHtml(appsRoot: string = DEFAULT_APPS_ROOT, cls = 'seo-block'): string {
  const items = OTHER_TOOLS.map(
    (t) => `<li><a href="${esc(appsRoot + t.id + '/')}">${esc(t.label)}</a><span class="other-tools-desc">（${esc(t.name)}）${esc(t.desc)}</span></li>`,
  ).join('');
  return `<section class="${cls} other-tools-sec" aria-labelledby="other-tools-h">
  <h2 id="other-tools-h">ほかの無料ツール</h2>
  <ul class="other-tools-list">${items}<li><a href="${esc(appsRoot + HUB_DIR)}">すべての無料ツールを見る（Dougubako）</a><span class="other-tools-desc">文章・計算・画像・お金・仕事の書類のツールをまとめた入口</span></li></ul>
</section>`;
}

/** フッターの HTML（<footer ...>…</footer>）の先頭に「ほかの無料ツール」を差しこむ */
export const withOtherTools = (footer: string, appsRoot: string = DEFAULT_APPS_ROOT) => footer.replace(/(<footer[^>]*>)/, `$1\n  ${otherToolsFooterHtml(appsRoot)}`);
