/**
 * ハブの静的ページ（トップ・カテゴリ別・規約）の HTML と、SEO 用のデータ（canonical・OGP・構造化データ・sitemap・robots）。
 * vite.config.ts（ビルド時）とテストから使う。DOM に触れない純粋な関数だけ。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { CATEGORIES, categoryById, type Category, type CategoryId } from './data/categories.ts';
import { COMBOS } from './data/combos.ts';
import { TOOLS, toolById, type Tool } from './data/tools.ts';
import { desktopAssets, isExternalTool, landingHref, releaseListUrl, releaseTagUrl, REPO_TREE_URL, toolHref, type LinkCtx } from './lib/links.ts';
import { UPDATES_PAGE, updatesBody } from './updatesPage.ts';

export const APP_NAME = 'Dougubako';
export const APP_NAME_JA = 'どうぐばこ';
export const SITE_NAME = `${APP_NAME}（${APP_NAME_JA}）`;
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/tools/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';
export const MAIL_SUBJECT = '【お問い合わせ】Dougubako';

export type SiteOpts = LinkCtx & {
  siteUrl: string;
  noindex: boolean;
  email: string;
  year: number;
  /** デスクトップアプリの版（id → version）。apps/<id>/package.json から読む */
  versions: Record<string, string>;
};

export type PageKind = 'top' | 'category' | 'legal' | 'updates';
export type Page = {
  id: string;
  kind: PageKind;
  /** ハブ内の相対パス（'' はトップ） */
  path: string;
  title: string;
  description: string;
  category?: CategoryId;
};

export const TOP: Page = {
  id: 'top',
  kind: 'top',
  path: '',
  title: '無料ツールの入口｜文字数・計算・画像・QR・請求書｜Dougubako（どうぐばこ）',
  description:
    '文字数カウント、日付・年齢・お金の計算、画像の圧縮・変換、QR コード、請求書の作成、立替精算など、登録不要で使える無料ツールの入口です。キーワードで探して、目的のページへすぐ移動できます。Windows・Mac 用のデスクトップアプリも。',
};

export const CATEGORY_PAGES: Page[] = CATEGORIES.map((c) => ({ id: c.id, kind: 'category', path: c.path, title: c.title, description: c.description, category: c.id }));

export const LEGAL_PAGES: Page[] = [
  { id: 'terms', kind: 'legal', path: 'terms/', title: `利用規約｜${SITE_NAME}`, description: `${SITE_NAME}（無料ツールの入口）の利用規約です。サービスの内容、禁止事項、免責、規約の変更、お問い合わせ窓口について定めています。` },
  { id: 'privacy', kind: 'legal', path: 'privacy/', title: `プライバシーポリシー｜${SITE_NAME}`, description: `${SITE_NAME}の利用者情報の取り扱い（お気に入りは端末にだけ保存、アクセス解析なし）について。` },
];

export const ALL_PAGES: Page[] = [TOP, ...CATEGORY_PAGES, UPDATES_PAGE, ...LEGAL_PAGES];

/* ───────── 小物 ───────── */

export const esc = (s: string) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const jsonLd = (o: unknown) => `<script type="application/ld+json">${JSON.stringify(o).replace(/</g, '\\u003c')}</script>`;

export function normalizeSiteUrl(raw: string | undefined): string {
  const v = (raw ?? '').trim() || DEFAULT_SITE_URL;
  const u = new URL(v);
  return u.href.endsWith('/') ? u.href : `${u.href}/`;
}
export const normalizeBase = (b: string) => `/${b.replace(/^\/+|\/+$/g, '')}/`.replace(/^\/\/$/, '/');
/** 各アプリの置き場所。既定はハブの 1 つ上（/bosai_site/tools/ → /bosai_site/） */
export const defaultAppsRoot = (siteUrl: string) => new URL('../', siteUrl).pathname;

export function mailtoHref(email: string, subject: string): string {
  const e = email.trim();
  if (!/^[^@\s]+@[^@\s]+$/.test(e)) return '';
  return `mailto:${e}?subject=${encodeURIComponent(subject)}`;
}

const abs = (href: string, siteUrl: string) => new URL(href, siteUrl).href;
const pageUrl = (p: Page, siteUrl: string) => `${siteUrl}${p.path}`;
const versionOf = (t: Tool, o: SiteOpts) => o.versions[t.id] ?? t.desktop!.version;

/** カテゴリに入るツール（そのカテゴリがメインのものを先に） */
export function toolsIn(c: CategoryId): Tool[] {
  const list = TOOLS.filter((t) => t.categories.includes(c));
  return [...list.filter((t) => t.categories[0] === c), ...list.filter((t) => t.categories[0] !== c)];
}

/** 新着（公開日時の新しい順） */
export const newest = (n: number) => [...TOOLS].sort((a, b) => b.since.localeCompare(a.since)).slice(0, n);

/* ───────── head ───────── */

export function headHtml(p: Page, o: SiteOpts): string {
  const url = pageUrl(p, o.siteUrl);
  const og = `${o.siteUrl}og.png`;
  const tags = [
    `<title>${esc(p.title)}</title>`,
    `<meta name="description" content="${esc(p.description)}">`,
    `<link rel="canonical" href="${esc(url)}">`,
    `<meta name="robots" content="${o.noindex ? 'noindex, nofollow' : 'index, follow, max-image-preview:large'}">`,
    `<meta property="og:type" content="${p.kind === 'top' ? 'website' : 'article'}">`,
    `<meta property="og:site_name" content="${esc(SITE_NAME)}">`,
    `<meta property="og:locale" content="ja_JP">`,
    `<meta property="og:title" content="${esc(p.title)}">`,
    `<meta property="og:description" content="${esc(p.description)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:image" content="${esc(og)}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:image" content="${esc(og)}">`,
  ];
  return [...tags, ...structuredData(p, o).map(jsonLd)].join('\n    ');
}

/** 構造化データ。トップは WebSite（サイト内検索）・ItemList・FAQPage、カテゴリは BreadcrumbList・ItemList */
export function structuredData(p: Page, o: SiteOpts): object[] {
  const top = o.siteUrl;
  const itemList = (name: string, tools: Tool[]) => ({
    '@context': 'https://schema.org',
    '@type': 'ItemList',
    name,
    numberOfItems: tools.length,
    itemListElement: tools.map((t, i) => ({ '@type': 'ListItem', position: i + 1, name: `${t.label}｜${t.name}`, url: abs(toolHref(t, o), top) })),
  });
  if (p.kind === 'top') {
    return [
      {
        '@context': 'https://schema.org',
        '@type': 'WebSite',
        name: SITE_NAME,
        alternateName: [APP_NAME, APP_NAME_JA],
        url: top,
        inLanguage: 'ja',
        description: p.description,
        potentialAction: { '@type': 'SearchAction', target: { '@type': 'EntryPoint', urlTemplate: `${top}?q={search_term_string}` }, 'query-input': 'required name=search_term_string' },
      },
      itemList('無料ツールの一覧', TOOLS.filter((t) => t.status === 'live')),
      {
        '@context': 'https://schema.org',
        '@type': 'FAQPage',
        mainEntity: TOP_FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
      },
    ];
  }
  if (p.kind === 'category') {
    const c = categoryById(p.category!);
    const out: object[] = [
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: APP_NAME, item: top },
          { '@type': 'ListItem', position: 2, name: c.h1, item: pageUrl(p, top) },
        ],
      },
      itemList(c.h1, toolsIn(c.id).filter((t) => t.status === 'live')),
    ];
    if (c.id === 'desktop') {
      for (const t of TOOLS.filter((x) => x.kind === 'desktop' && x.status === 'live')) {
        const v = versionOf(t, o);
        out.push({
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          name: t.name,
          alternateName: t.kana,
          description: t.description,
          applicationCategory: 'UtilitiesApplication',
          operatingSystem: 'Windows, macOS, Linux',
          softwareVersion: v,
          downloadUrl: releaseTagUrl(t, v),
          url: abs(toolHref(t, o), top),
          offers: { '@type': 'Offer', price: '0', priceCurrency: 'JPY' },
        });
      }
    }
    return out;
  }
  return [];
}

/* ───────── 本文の部品 ───────── */

export const TOP_FAQ = [
  { q: 'どのツールも無料ですか？ 登録は必要ですか？', a: 'すべて無料で、会員登録やログインも不要です。ブラウザで開くだけで使えます。デスクトップアプリも無料でダウンロードできます。' },
  { q: '入力した文章や画像はどこかに送信されますか？', a: 'ブラウザで使うツールは、入力した文章・数値・画像を端末の中だけで処理し、運営者のサーバーには送りません。このページのお気に入りも、お使いのブラウザにだけ保存されます。' },
  { q: 'スマホでも使えますか？', a: 'ブラウザのツールは iPhone・Android でも使えます。デスクトップアプリは Windows・Mac・Linux 用です。' },
  { q: '目的のツールが見つからないときは？', a: 'ページ上部の検索に「pdf」「税込」「qr」「年齢」のように入れると、ツールと用途別のページを探せます。ほしいツールの要望はお問い合わせからどうぞ。' },
];

const POPULAR_QUERIES = ['文字数', '税込', 'QR', '画像 圧縮', '年齢', '請求書', 'pdf', '割り勘'];

const ICONS: Record<CategoryId | 'star' | 'search' | 'arrow' | 'download', string> = {
  bunsho: '<path d="M5 4h10l4 4v12H5z"/><path d="M8 11h8M8 14h8M8 17h5"/>',
  keisan: '<rect x="5" y="3" width="14" height="18" rx="2"/><path d="M8 7h8M8 12h2M14 12h2M8 16h2M14 16h2"/>',
  'gazou-pdf': '<rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="9" cy="10" r="1.6"/><path d="m4 17 5-5 4 4 3-3 4 4"/>',
  okane: '<circle cx="12" cy="12" r="8"/><path d="m9 8 3 4 3-4M9 13h6M9 16h6M12 12v6"/>',
  shigoto: '<rect x="3" y="7" width="18" height="12" rx="2"/><path d="M9 7V5h6v2M3 12h18"/>',
  kurashi: '<path d="M4 11 12 4l8 7v9H4z"/><path d="M10 20v-5h4v5"/>',
  desktop: '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M9 20h6M12 16v4"/>',
  star: '<path d="m12 3.5 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z"/>',
  search: '<circle cx="11" cy="11" r="6"/><path d="m16 16 4 4"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  download: '<path d="M12 4v11M7 10l5 5 5-5M5 20h14"/>',
};
export const icon = (name: keyof typeof ICONS, cls = 'ic') =>
  `<svg class="${cls}" viewBox="0 0 24 24" width="24" height="24" aria-hidden="true" focusable="false" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONS[name]}</svg>`;

function badge(t: Tool): string {
  if (t.status === 'soon') return '<span class="badge badge-soon">近日公開</span>';
  if (t.kind === 'desktop') return '<span class="badge badge-desk">Win・Mac・Linux</span>';
  if (t.kind === 'extension') return '<span class="badge">Chrome 拡張</span>';
  return '<span class="badge badge-web">ブラウザで使える</span>';
}

/** お気に入りボタン（JavaScript が有効になるまで隠す） */
const favButton = (t: Tool) =>
  t.status === 'live'
    ? `<button type="button" class="fav" data-fav="${t.id}" aria-pressed="false" aria-label="${esc(t.name)}をお気に入りに追加" hidden>${icon('star')}</button>`
    : '';

/** ツールのカード。maxLandings を超える用途別ページは「ほか N 件」にまとめる */
export function toolCard(t: Tool, o: SiteOpts, opt: { maxLandings?: number; level?: 2 | 3; moreHref?: string; anchor?: boolean } = {}): string {
  const level = opt.level ?? 3;
  const href = toolHref(t, o);
  const max = opt.maxLandings ?? Infinity;
  const shown = t.landings.slice(0, max);
  const rest = t.landings.length - shown.length;
  const cat = t.categories[0];
  const title = `<a class="tool-link" href="${esc(href)}">${esc(t.label)}</a>`;
  const landings = shown.length
    ? `<ul class="uses" aria-label="${esc(t.name)}の用途別ページ">${shown.map((l) => `<li><a href="${esc(landingHref(t, l.path, o))}">${esc(l.name)}</a></li>`).join('')}${
        rest > 0 ? `<li class="more"><a href="${esc(opt.moreHref ?? `${o.base}${categoryById(cat).path}#${t.id}`)}">ほか ${rest} 件</a></li>` : ''
      }</ul>`
    : '';
  return `<article class="tool cat-${cat}${t.status === 'soon' ? ' is-soon' : ''}"${opt.anchor === false ? '' : ` id="${t.id}"`} data-tool="${t.id}">
  <div class="tool-top"><span class="tool-ic">${icon(cat)}</span><div class="tool-titles"><h${level} class="tool-h">${title}</h${level}><p class="tool-name">${esc(t.name)}<span class="kana">（${esc(t.kana)}）</span></p></div>${favButton(t)}</div>
  <p class="tool-desc">${esc(t.description)}</p>
  ${landings}
  <p class="tool-meta">${badge(t)}${t.status === 'live' && isExternalTool(t) ? `<a class="open" href="${esc(href)}">開く${icon('arrow', 'ic ic-s')}</a>` : ''}</p>
</article>`;
}

function searchBox(o: SiteOpts, big: boolean): string {
  return `<div class="search${big ? ' search-big' : ''}" id="search" data-base="${esc(o.base)}" data-apps-root="${esc(o.appsRoot)}">
  <form role="search" action="${esc(o.base)}" method="get" class="search-form">
    <label for="q" class="search-label">${big ? 'やりたいことで探す' : 'ツールを探す'}</label>
    <div class="search-field">${icon('search')}<input id="q" name="q" type="search" autocomplete="off" enterkeyhint="search" placeholder="例: pdf、税込、qr、年齢"><button type="submit" class="search-go">検索</button></div>
  </form>
</div>`;
}

function comboHtml(o: SiteOpts, combos = COMBOS, level: 2 | 3 = 3): string {
  return `<ol class="combos">${combos
    .map(
      (c) => `<li class="combo"><h${level} class="combo-h">${esc(c.title)}</h${level}><p class="combo-scene">${esc(c.scene)}</p><ol class="steps">${c.steps
        .map((s) => {
          const t = toolById(s.tool)!;
          const href = s.path ? landingHref(t, s.path, o) : toolHref(t, o);
          const name = s.path ? t.landings.find((l) => l.path === s.path)!.name : t.label;
          return `<li><a href="${esc(href)}">${esc(name)}</a><span class="step-note">${esc(s.note)}</span></li>`;
        })
        .join('')}</ol></li>`,
    )
    .join('')}</ol>`;
}

const catNav = (o: SiteOpts, current?: CategoryId) =>
  `<nav class="cat-nav" aria-label="カテゴリ"><ul>${CATEGORIES.map(
    (c) => `<li><a class="cat-pill cat-${c.id}" href="${o.base}${c.path}"${c.id === current ? ' aria-current="page"' : ''}>${icon(c.id)}<span>${esc(c.name)}</span></a></li>`,
  ).join('')}</ul></nav>`;

/* ───────── ページ本文 ───────── */

function topBody(o: SiteOpts): string {
  const fresh = newest(6);
  const sections = CATEGORIES.map((c) => {
    // トップでは各カテゴリの全ツールを並べる（複数のカテゴリに出るツールもある。ページ内の id はカテゴリページ側にだけ付ける）
    const tools = toolsIn(c.id);
    const n = tools.length;
    return `<section class="cat-sec cat-${c.id}" aria-labelledby="h-${c.id}">
  <div class="sec-head"><h2 id="h-${c.id}">${icon(c.id)}${esc(c.h1)}</h2><a class="sec-more" href="${o.base}${c.path}">${esc(c.name)}のツールをすべて見る（${n}）${icon('arrow', 'ic ic-s')}</a></div>
  <div class="cards">${tools.map((t) => toolCard(t, o, { maxLandings: 4, anchor: false })).join('\n')}</div>
</section>`;
  }).join('\n');
  return `<section class="hero" aria-labelledby="hero-h">
  <p class="eyebrow">登録不要・無料・ブラウザだけで</p>
  <h1 id="hero-h">無料ツールの入口<span class="h1-sub">文字数・計算・画像・QR・書類を、ここからすぐ</span></h1>
  ${searchBox(o, true)}
  <div class="popular"><span class="popular-label">よく探されている言葉:</span><ul>${POPULAR_QUERIES.map((q) => `<li><a class="qchip" href="${esc(o.base)}?q=${encodeURIComponent(q)}" data-q="${esc(q)}">${esc(q)}</a></li>`).join('')}</ul></div>
</section>
${catNav(o)}
<section class="favs" id="favs" aria-labelledby="h-favs" hidden>
  <div class="sec-head"><h2 id="h-favs">${icon('star')}お気に入り</h2></div>
  <div id="fav-list"><p class="fav-empty">各ツールの ☆ を押すと、ここに並びます（この端末のブラウザにだけ保存されます）。</p></div>
</section>
<section class="fresh" aria-labelledby="h-new">
  <div class="sec-head"><h2 id="h-new">新着</h2></div>
  <ol class="fresh-list">${fresh
    .map(
      (t) =>
        `<li><a href="${esc(toolHref(t, o))}"><span class="fresh-cat">${icon(t.categories[0])}${esc(categoryById(t.categories[0]).name)}</span><span class="fresh-name">${esc(t.label)}</span><span class="fresh-sub">${esc(t.name)}</span>${t.status === 'soon' ? '<span class="badge badge-soon">近日公開</span>' : ''}</a></li>`,
    )
    .join('')}</ol>
</section>
${sections}
<section class="combo-sec" aria-labelledby="h-combo">
  <div class="sec-head"><h2 id="h-combo">よく使われる組み合わせ</h2></div>
  <p class="sec-lead">場面ごとに、続けて使うと便利なツールの順番です。</p>
  ${comboHtml(o)}
</section>
<section class="about" aria-labelledby="h-about">
  <h2 id="h-about">Dougubako（どうぐばこ）について</h2>
  <p>Dougubako は、文章・計算・画像・お金・仕事の書類・暮らしに使える無料ツールの入口です。どのツールも登録不要で、入力した内容はお使いの端末の中だけで処理します。ツールの名前を知らなくても、やりたいこと（「pdf」「税込」「qr」など）で検索すれば、目的のページへ直接移動できます。</p>
  <h3>よくある質問</h3>
  <dl class="faq">${TOP_FAQ.map((f) => `<div><dt>${esc(f.q)}</dt><dd>${esc(f.a)}</dd></div>`).join('')}</dl>
</section>`;
}

const breadcrumb = (o: SiteOpts, name: string) =>
  `<nav class="crumbs" aria-label="パンくずリスト"><ol><li><a href="${o.base}">${APP_NAME}</a></li><li><span aria-current="page">${esc(name)}</span></li></ol></nav>`;

function categoryBody(c: Category, o: SiteOpts): string {
  const tools = toolsIn(c.id);
  const ids = new Set(tools.map((t) => t.id));
  const combos = COMBOS.filter((x) => x.steps.some((s) => ids.has(s.tool)));
  const landingCount = tools.reduce((n, t) => n + t.landings.length, 0);
  const others = CATEGORIES.filter((x) => x.id !== c.id);
  const main =
    c.id === 'desktop'
      ? desktopMain(o)
      : `<div class="cards cards-wide">${tools.map((t) => toolCard(t, o, { level: 2 })).join('\n')}</div>`;
  return `${breadcrumb(o, c.h1)}
<section class="cat-hero cat-${c.id}" aria-labelledby="hero-h">
  <h1 id="hero-h">${icon(c.id)}${esc(c.h1)}</h1>
  <p class="lead">${esc(c.lead)}</p>
  <p class="count">${tools.length} 個のツール${landingCount ? `・${landingCount} 個の用途別ページ` : ''}</p>
  ${searchBox(o, false)}
</section>
${catNav(o, c.id)}
${main}
${
  combos.length
    ? `<section class="combo-sec" aria-labelledby="h-combo"><div class="sec-head"><h2 id="h-combo">一緒に使うと便利な組み合わせ</h2></div>${comboHtml(o, combos)}</section>`
    : ''
}
<section class="other-cats" aria-labelledby="h-other">
  <h2 id="h-other">ほかのカテゴリ</h2>
  <ul class="other-list">${others.map((x) => `<li><a href="${o.base}${x.path}">${icon(x.id)}<span><strong>${esc(x.h1)}</strong><small>${esc(x.short)}</small></span></a></li>`).join('')}</ul>
</section>`;
}

/** デスクトップアプリのページ: ダウンロード（OS 別）と、署名なしの警告の開き方 */
function desktopMain(o: SiteOpts): string {
  const apps = TOOLS.filter((t) => t.kind === 'desktop');
  const ext = TOOLS.filter((t) => t.kind === 'extension');
  const appHtml = apps
    .map((t) => {
      const v = versionOf(t, o);
      const assets = desktopAssets(t, v);
      return `<article class="desk cat-desktop" id="${t.id}" data-tool="${t.id}">
  <div class="tool-top"><span class="tool-ic">${icon('desktop')}</span><div class="tool-titles"><h2 class="tool-h">${esc(t.name)}<span class="kana">（${esc(t.kana)}）</span></h2><p class="tool-name">${esc(t.label)}</p></div>${favButton(t)}</div>
  <p class="tool-desc">${esc(t.description)}</p>
  <ul class="feat">${t.desktop!.features.map((f) => `<li>${esc(f)}</li>`).join('')}</ul>
  <h3 class="dl-h">ダウンロード <span class="ver">最新版 v${esc(v)}</span></h3>
  <ul class="dl-list">${assets
    .map(
      (a) =>
        `<li><a class="dl" data-os="${a.os}" href="${esc(a.url)}" download>${icon('download')}<span class="dl-text"><strong>${esc(a.label)}</strong><small>${esc(a.note)}</small><small class="dl-file">${esc(a.file)}</small></span><span class="rec-label" hidden>おすすめ</span></a></li>`,
    )
    .join('')}</ul>
  <p class="desk-links"><a href="${esc(releaseTagUrl(t, v))}">v${esc(v)} の更新内容</a><a href="${esc(releaseListUrl(t))}">すべての版</a><a href="${esc(`${REPO_TREE_URL}/${t.id}#readme`)}">使い方（README）</a></p>
</article>`;
    })
    .join('\n');
  return `<p class="os-note" id="os-note" aria-live="polite"></p>
<div class="desk-list">${appHtml}</div>
<section class="warn" aria-labelledby="h-warn">
  <h2 id="h-warn">はじめて開くときの警告について</h2>
  <p>これらのアプリには、まだコード署名（有料の開発者証明書）をしていません。そのため初回の起動時に OS の警告が出ます。配布ファイルは GitHub の公式リリースページからだけダウンロードしてください。</p>
  <div class="warn-grid">
    <section class="os-box" id="os-windows" aria-labelledby="h-win"><h3 id="h-win">Windows</h3>
      <p>「Windows によって PC が保護されました」（Microsoft Defender SmartScreen）と表示されたら:</p>
      <ol><li>画面の「<strong>詳細情報</strong>」を押す</li><li>アプリ名と発行元「不明な発行元」を確認して「<strong>実行</strong>」を押す</li><li>インストーラーの案内に沿ってインストールする</li></ol>
      <p class="small">ブラウザがダウンロードを止めたときは、ダウンロード一覧のメニューから「保存」→「保持する」を選びます。</p>
    </section>
    <section class="os-box" id="os-mac" aria-labelledby="h-mac"><h3 id="h-mac">Mac</h3>
      <p>.dmg を開いてアプリを「アプリケーション」フォルダにドラッグします。「開発元を検証できないため開けません」と表示されたら:</p>
      <ol><li>いったん「完了」で閉じる</li><li>「<strong>システム設定</strong>」→「<strong>プライバシーとセキュリティ</strong>」を開く</li><li>下のほうの「〜は開発元を確認できないため…」の横の「<strong>このまま開く</strong>」を押し、パスワードを入れる</li></ol>
      <p class="small">macOS 14 以前は、Finder でアプリを Control キーを押しながらクリック →「開く」でも開けます。「壊れているため開けません」と出るときは、ターミナルで <code>xattr -cr /Applications/アプリ名.app</code> を実行してから開いてください。</p>
    </section>
    <section class="os-box" id="os-linux" aria-labelledby="h-linux"><h3 id="h-linux">Linux</h3>
      <p>AppImage は 1 つのファイルでそのまま動きます。</p>
      <ol><li>ファイルを右クリック →「プロパティ」→「プログラムとして実行可能」をオン（またはターミナルで <code>chmod +x ファイル名.AppImage</code>）</li><li>ダブルクリックで起動</li></ol>
      <p class="small">起動しないときは FUSE を入れてください（Ubuntu 22.04 以降: <code>sudo apt install libfuse2</code>。24.04 は <code>libfuse2t64</code>）。</p>
    </section>
  </div>
</section>
${
  ext.length
    ? `<section class="ext" aria-labelledby="h-ext"><h2 id="h-ext">Chrome 拡張</h2><div class="cards">${ext.map((t) => toolCard(t, o)).join('')}</div></section>`
    : ''
}
<section class="about" aria-labelledby="h-desk-faq">
  <h2 id="h-desk-faq">デスクトップアプリのよくある質問</h2>
  <dl class="faq">
    <div><dt>無料ですか？</dt><dd>無料です。広告や利用登録もありません。</dd></div>
    <div><dt>データはどこに保存されますか？</dt><dd>コピー履歴・スクリーンショットの整理履歴・作業記録は、すべてお使いのパソコンの中に保存し、外部には送りません。</dd></div>
    <div><dt>アンインストールするには？</dt><dd>Windows は「設定」→「アプリ」から、Mac は「アプリケーション」フォルダからゴミ箱へ、Linux は AppImage ファイルを削除します。</dd></div>
  </dl>
</section>`;
}

/* ───────── 規約 ───────── */

export function contactHtml(email: string): string {
  const mail = mailtoHref(email, MAIL_SUBJECT);
  return mail ? `<a href="${esc(mail)}">${esc(email)}</a>（件名「${esc(MAIL_SUBJECT)}」）` : CONTACT_PLACEHOLDER;
}

function legalBody(p: Page, o: SiteOpts): string {
  const contact = contactHtml(o.email);
  const head = (h: string) => `${breadcrumb(o, h)}<article class="legal"><h1 id="hero-h">${h}</h1><p class="note">この文書は雛形です。運営者名などは公開前に確定させます。</p>`;
  if (p.id === 'terms') {
    return `${head('利用規約')}
<p>この利用規約（以下「本規約」）は、${OPERATOR_PLACEHOLDER}（以下「運営者」）が提供する「${SITE_NAME}」（以下「本サービス」）の利用条件を定めるものです。利用者は、本サービスを利用することで本規約に同意したものとみなします。</p>
<h2>1. 本サービスの内容</h2><p>本サービスは、運営者が提供する Web ツール・デスクトップアプリへの案内（一覧・検索・お気に入り）を無料で提供します。各ツールの利用には、それぞれのツールの利用規約も適用されます。</p>
<h2>2. 禁止事項</h2><p>法令または公序良俗に反する行為、本サービスの運営を妨げる行為、本サービスへの不正なアクセス、その他運営者が不適切と判断する行為を禁止します。</p>
<h2>3. 免責</h2><p>運営者は、本サービスおよび案内先の各ツールの正確性・完全性・有用性を保証しません。計算結果や作成した書類は、利用者自身の責任で確認してください。本サービスの利用により生じた損害について、運営者は故意または重過失がある場合を除き責任を負いません。デスクトップアプリはコード署名をしていない状態で配布しています。</p>
<h2>4. サービスの変更・停止</h2><p>運営者は、事前の通知なく本サービスの内容を変更し、または提供を停止することがあります。</p>
<h2>5. 規約の変更</h2><p>運営者は、必要に応じて本規約を変更できます。変更後の規約は、本サービス上に掲示した時点から効力を生じます。</p>
<h2>6. 準拠法・管轄</h2><p>本規約は日本法に準拠し、本サービスに関する紛争は、運営者の所在地を管轄する裁判所を第一審の専属的合意管轄裁判所とします。</p>
<h2>お問い合わせ窓口</h2><p>運営者: ${OPERATOR_PLACEHOLDER}<br>連絡先: ${contact}</p>
<p class="updated">制定日: 2026 年 12 月 1 日</p></article>`;
  }
  return `${head('プライバシーポリシー')}
<p>${OPERATOR_PLACEHOLDER}（以下「運営者」）は、「${SITE_NAME}」（以下「本サービス」）における利用者の情報の取り扱いを、次のとおり定めます。</p>
<h2>1. 端末に保存する情報</h2><p>お気に入りに追加したツールと、表示の設定（ライト／ダーク）は、利用者の端末のブラウザ（localStorage）にだけ保存します。これらは運営者に送信されません。ブラウザの設定からいつでも削除できます。</p>
<h2>2. 検索</h2><p>本サービスのキーワード検索は、ブラウザの中だけで行います。入力した言葉は運営者や第三者に送信されません。</p>
<h2>3. アクセス解析・広告・外部への通信</h2><p>本サービスはアクセス解析ツール・広告・外部のフォントを使用しておらず、ページを開いても運営者以外のサーバーへの通信は発生しません。デスクトップアプリのダウンロードは GitHub（GitHub, Inc.）のリリースページから行われます。本サービスを配信するホスティング事業者が、アクセスログ（IP アドレスなど）を記録する場合があります。</p>
<h2>4. お問い合わせで受け取る情報</h2><p>メールでお問い合わせをいただいた場合、メールアドレスと本文を、返信のためにだけ利用します。法令に基づく場合を除き、本人の同意なく第三者に提供しません。</p>
<h2>5. 案内先の各ツール</h2><p>案内先の各ツールでの情報の取り扱いは、それぞれのツールのプライバシーポリシーをご確認ください。</p>
<h2>6. 改定</h2><p>本ポリシーは必要に応じて改定し、本サービス上に掲示した時点から効力を生じます。</p>
<h2>お問い合わせ窓口</h2><p>運営者: ${OPERATOR_PLACEHOLDER}<br>連絡先: ${contact}</p>
<p class="updated">制定日: 2026 年 12 月 1 日</p></article>`;
}

export function bodyHtml(p: Page, o: SiteOpts): string {
  if (p.kind === 'top') return topBody(o);
  if (p.kind === 'category') return categoryBody(categoryById(p.category!), o);
  if (p.kind === 'updates') return updatesBody(o);
  return legalBody(p, o);
}

/* ───────── 共通の枠 ───────── */

export function footerHtml(o: SiteOpts): string {
  const mail = mailtoHref(o.email, MAIL_SUBJECT);
  const contact = mail ? `<a href="${esc(mail)}">お問い合わせ</a>` : '<span>お問い合わせ（準備中）</span>';
  const live = TOOLS.filter((t) => t.status === 'live');
  return `<footer class="site-footer">
  <div class="foot-grid">
    <nav aria-label="カテゴリ（フッター）"><h2 class="foot-h">カテゴリ</h2><ul>${CATEGORIES.map((c) => `<li><a href="${o.base}${c.path}">${esc(c.h1)}</a></li>`).join('')}</ul></nav>
    <nav aria-label="ツール（フッター）"><h2 class="foot-h">ツール</h2><ul>${live.map((t) => `<li><a href="${esc(toolHref(t, o))}">${esc(t.label)}</a></li>`).join('')}</ul></nav>
    <nav aria-label="サイト情報"><h2 class="foot-h">${APP_NAME}</h2><ul><li><a href="${o.base}">トップ</a></li><li>${contact}</li><li><a href="${o.base}terms/">利用規約</a></li><li><a href="${o.base}privacy/">プライバシーポリシー</a></li></ul></nav>
  </div>
  <p class="copy">© ${o.year} ${OPERATOR_PLACEHOLDER} ／ ${SITE_NAME}</p>
</footer>`;
}

/** テンプレート（index.html をビルドしたもの）のプレースホルダーを埋めて 1 ページにする */
export function renderPage(template: string, p: Page, o: SiteOpts): string {
  return template
    .replace('<!--HEAD-->', headHtml(p, o))
    .replace('<!--BODY-->', bodyHtml(p, o))
    .replace('<!--FOOTER-->', footerHtml(o))
    .replace(/%LINK_BASE%/g, o.base)
    .replace(/data-page="[^"]*"/, `data-page="${p.id}"`);
}

export function sitemapXml(o: SiteOpts, lastmod: string): string {
  const prio = (p: Page) => (p.kind === 'top' ? '1.0' : p.kind === 'category' ? '0.8' : '0.2');
  const urls = ALL_PAGES.map((p) => `  <url><loc>${esc(pageUrl(p, o.siteUrl))}</loc><lastmod>${lastmod}</lastmod><priority>${prio(p)}</priority></url>`);
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

export function robotsTxt(o: Pick<SiteOpts, 'siteUrl' | 'noindex'>): string {
  if (o.noindex) return 'User-agent: *\nDisallow: /\n';
  return `User-agent: *\nAllow: /\n\nSitemap: ${o.siteUrl}sitemap.xml\n`;
}
