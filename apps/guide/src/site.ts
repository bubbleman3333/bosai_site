/**
 * サイト全体の静的ページの組み立て（HTML・構造化データ・sitemap.xml・robots.txt・RSS）。
 * vite.config.ts がビルド時に呼び、dist/ に書き出す。開発サーバーでは URL に合うページをその場で返す。
 */
import { CATEGORIES, categoryById, type Category } from './data/categories.ts';
import { plainLength, relatedArticles, type Article } from './lib/content.ts';
import { toolHref, toolLabel } from './lib/links.ts';
import { esc, renderMarkdown, type TocItem } from './lib/markdown.ts';

export const SITE_NAME = 'Dougubako ガイド';
export const SITE_NAME_SHORT = 'ガイド';
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/guide/';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const EDITOR_NAME = 'Dougubako ガイド編集部';
export const MAIL_SUBJECT = '【お問い合わせ】Dougubako ガイド';
export const TOP_TITLE = 'Dougubako ガイド｜計算・書類・画像・PDF の「やり方」がわかる使い方ガイド';
export const TOP_DESCRIPTION =
  '消費税の端数処理、源泉徴収の計算、インボイスの請求書の書き方、PDF の結合、画像の容量を小さくする方法、和暦の早見表など、調べものの答えを結論から説明する無料の使い方ガイド。読んだらそのまま無料ツールで計算・作成できます。';

export type SiteOpts = {
  /** 公開 URL（末尾 /）。例: https://bubbleman3333.github.io/bosai_site/guide/ */
  siteUrl: string;
  /** このサイトのパス（末尾 /）。例: /bosai_site/guide/ */
  base: string;
  /** ほかのアプリが並ぶルート（末尾 /）。例: /bosai_site/ */
  appsRoot: string;
  noindex: boolean;
  /** お問い合わせ先（VITE_CONTACT_EMAIL）。空ならお問い合わせは「準備中」 */
  email: string;
  year: number;
  /** ビルド日（YYYY-MM-DD）。記事以外のページの lastmod */
  buildDate: string;
  /** OGP 画像がある記事のスラッグ（public/og/<slug>.png） */
  ogSlugs: Set<string>;
};

export type Crumb = { name: string; path: string };

export type Page = {
  /** base からの相対パス（'' はトップ、末尾 /） */
  path: string;
  title: string;
  description: string;
  kind: 'top' | 'article' | 'category' | 'tag' | 'legal' | 'about' | '404';
  bodyHtml: string;
  jsonLd: object[];
  ogImage: string;
  ogType: 'website' | 'article';
  noindex?: boolean;
  lastmod: string;
  /** 記事ページのとき */
  article?: Article;
};

export function normalizeSiteUrl(url: string | undefined): string {
  const u = (url ?? '').trim() || DEFAULT_SITE_URL;
  return u.endsWith('/') ? u : `${u}/`;
}

export function normalizeBase(base: string): string {
  let b = base.trim() || '/';
  if (!b.startsWith('/')) b = `/${b}`;
  if (!b.endsWith('/')) b = `${b}/`;
  return b;
}

/** /bosai_site/guide/ → /bosai_site/ */
export function defaultAppsRoot(siteUrl: string): string {
  const p = new URL(siteUrl).pathname.replace(/[^/]+\/$/, '');
  return normalizeBase(p);
}

export const mailtoHref = (email: string, subject: string) => `mailto:${email}?subject=${encodeURIComponent(subject)}`;

/** 2026-12-01 → 2026年12月1日 */
export function jaDate(d: string): string {
  const [y, m, day] = d.split('-').map(Number);
  return `${y}年${m}月${day}日`;
}

export const readMinutes = (a: Article) => Math.max(1, Math.round(plainLength(a.body) / 500));

export const tagPath = (tag: string) => `tag/${encodeURIComponent(tag)}/`;
export const categoryPath = (c: Category | string) => `category/${typeof c === 'string' ? c : c.id}/`;

/** タグごとの記事数（多い順） */
export function tagCounts(articles: Article[]): [string, number][] {
  const m = new Map<string, number>();
  for (const a of articles) for (const t of a.tags) m.set(t, (m.get(t) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ja'));
}

/** タグページを検索エンジンに載せるのは、記事が 2 本以上あるタグだけ（薄いページを作らない） */
export const TAG_INDEX_MIN = 2;

// ───────────────────────── 共通の部品

function ogImageFor(o: SiteOpts, slug?: string): string {
  return slug && o.ogSlugs.has(slug) ? `${o.siteUrl}og/${slug}.png` : `${o.siteUrl}og.png`;
}

function headerHtml(o: SiteOpts): string {
  return `<a class="skip" href="#main">本文へ移動</a>
<header class="site-header"><div class="wrap site-header__in">
<a class="brand" href="${o.base}"><img src="${o.base}favicon.svg" width="30" height="30" alt=""><span>Dougubako <b>ガイド</b></span></a>
<nav class="site-nav" aria-label="サイト"><a href="${o.base}#articles">記事一覧</a><a href="${o.appsRoot}tools/">ツール一覧</a></nav>
</div></header>`;
}

export function footerHtml(o: SiteOpts): string {
  const contact = o.email
    ? `<a href="${esc(mailtoHref(o.email, MAIL_SUBJECT))}">お問い合わせ（メール）</a>`
    : '<span>お問い合わせ（準備中）</span>';
  return `<footer class="site-footer"><div class="wrap">
<nav aria-label="カテゴリ" class="footer-cats"><p class="footer-h">カテゴリ</p><ul>${CATEGORIES.map((c) => `<li><a href="${o.base}${categoryPath(c)}">${esc(c.name)}</a></li>`).join('')}</ul></nav>
<nav aria-label="このサイトについて" class="footer-links"><ul>
<li><a href="${o.appsRoot}tools/">無料ツールの入口（Dougubako）</a></li>
<li><a href="${o.base}about/">このサイトについて・編集方針</a></li>
<li><a href="${o.base}terms/">利用規約</a></li>
<li><a href="${o.base}privacy/">プライバシーポリシー</a></li>
<li>${contact}</li>
<li><a href="${o.base}feed.xml">RSS</a></li>
</ul></nav>
<p class="copy">© ${o.year} ${OPERATOR_PLACEHOLDER}</p>
</div></footer>`;
}

function breadcrumbHtml(o: SiteOpts, crumbs: Crumb[]): string {
  const items = crumbs.map((c, i) =>
    i === crumbs.length - 1 ? `<li aria-current="page">${esc(c.name)}</li>` : `<li><a href="${o.base}${c.path}">${esc(c.name)}</a></li>`,
  );
  return `<nav class="breadcrumb" aria-label="パンくずリスト"><ol>${items.join('')}</ol></nav>`;
}

function breadcrumbLd(o: SiteOpts, crumbs: Crumb[]): object {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: o.siteUrl + c.path })),
  };
}

const publisherLd = (o: SiteOpts) => ({
  '@type': 'Organization',
  name: 'Dougubako',
  url: `${new URL(o.siteUrl).origin}${o.appsRoot}tools/`,
  logo: { '@type': 'ImageObject', url: `${o.siteUrl}icon-512.png`, width: 512, height: 512 },
});

/** 記事カード（一覧用）。data-search は検索用の文字列 */
function cardHtml(o: SiteOpts, a: Article, headingTag: 'h2' | 'h3' = 'h3'): string {
  const cat = categoryById(a.category)!;
  const search = [a.title, a.description, cat.name, ...a.tags, ...a.keywords].join(' ').toLowerCase();
  return `<li class="card" data-search="${esc(search)}" data-category="${a.category}"><article>
<p class="card__cat" style="--cat:${cat.color}">${esc(cat.name)}</p>
<${headingTag} class="card__title"><a href="${o.base}${a.slug}/">${esc(a.title)}</a></${headingTag}>
<p class="card__desc">${esc(a.description)}</p>
<p class="card__meta"><time datetime="${a.updated}">${jaDate(a.updated)}更新</time></p>
</article></li>`;
}

function cardsHtml(o: SiteOpts, list: Article[], headingTag: 'h2' | 'h3' = 'h3'): string {
  return `<ul class="cards">${list.map((a) => cardHtml(o, a, headingTag)).join('\n')}</ul>`;
}

function toolBoxHtml(o: SiteOpts, ref: string): string {
  const { name, page } = toolLabel(ref);
  return `<li><a class="tool-box" href="${esc(toolHref(ref, o.appsRoot))}"><span class="tool-box__name">${esc(name)}</span><span class="tool-box__page">${esc(page)}</span><span class="tool-box__go" aria-hidden="true">開く →</span></a></li>`;
}

function tocHtml(toc: TocItem[]): string {
  // H3 は直前の H2 の下に入れ子にする（番号は H2 だけに付く）
  let items = '';
  let open = false;
  for (const t of toc) {
    const link = `<a href="#${t.id}">${esc(t.text)}</a>`;
    if (t.depth === 3 && items) {
      items += `${open ? '' : '<ul>'}<li>${link}</li>`;
      open = true;
    } else {
      if (open) items += '</ul>';
      if (items) items += '</li>';
      items += `<li>${link}`;
      open = false;
    }
  }
  if (open) items += '</ul>';
  if (items) items += '</li>';
  return `<nav class="toc" aria-labelledby="toc-title"><details open><summary id="toc-title">目次</summary><ol>${items}</ol></details></nav>`;
}

// ───────────────────────── ページ

export function articlePage(o: SiteOpts, a: Article, all: Article[]): Page {
  const cat = categoryById(a.category)!;
  const slugs = new Set(all.map((x) => x.slug));
  const r = renderMarkdown(a.body, { base: o.base, appsRoot: o.appsRoot, slugs }, `${a.slug}.md`);
  const toc: TocItem[] = [...r.toc, { id: 'faq', text: 'よくある質問', depth: 2 }, { id: 'sources', text: '出典・参考にした情報', depth: 2 }, { id: 'tools', text: 'この記事で使うツール', depth: 2 }];
  const crumbs: Crumb[] = [
    { name: SITE_NAME, path: '' },
    { name: cat.name, path: categoryPath(cat) },
    { name: a.title, path: `${a.slug}/` },
  ];
  const related = relatedArticles(a, all, 4);
  const faqHtml = a.faq.map((f) => `<div class="faq__item"><h3 class="faq__q">${esc(f.q)}</h3><p class="faq__a">${esc(f.a)}</p></div>`).join('\n');
  const sourcesHtml = a.sources
    .map((s) => `<li>${s.url ? `<a href="${esc(s.url)}" rel="noopener" target="_blank">${esc(s.name)}<span class="sr-only">（新しいタブで開く）</span></a>` : esc(s.name)}（${esc(s.as_of)}）</li>`)
    .join('');
  const body = `${breadcrumbHtml(o, crumbs)}
<article class="article">
<header class="article__head">
<p class="article__cat"><a href="${o.base}${categoryPath(cat)}" style="--cat:${cat.color}">${esc(cat.name)}</a></p>
<h1>${esc(a.title)}</h1>
<p class="article__meta"><span>更新日 <time datetime="${a.updated}">${jaDate(a.updated)}</time></span><span>公開日 <time datetime="${a.published}">${jaDate(a.published)}</time></span><span>約 ${readMinutes(a)} 分で読めます</span></p>
<ul class="tag-list" aria-label="タグ">${a.tags.map((t) => `<li><a href="${o.base}${tagPath(t)}">#${esc(t)}</a></li>`).join('')}</ul>
</header>
${tocHtml(toc)}
<div class="prose">
${r.html}
</div>
<section class="faq" aria-labelledby="faq"><h2 id="faq">よくある質問</h2>
${faqHtml}
</section>
<section class="sources" aria-labelledby="sources"><h2 id="sources">出典・参考にした情報</h2>
<ul>${sourcesHtml}</ul>
<p class="note">記事の内容は更新日（${jaDate(a.updated)}）時点で確認したものです。税率・制度・アプリの画面は変わることがあります。手続きや申告の前に、出典の最新の情報を確認してください。</p>
</section>
<section class="tools" aria-labelledby="tools"><h2 id="tools">この記事で使うツール</h2>
<p>どれも無料・登録不要で、入力した内容やファイルはブラウザの中だけで処理されます。</p>
<ul class="tool-boxes">${a.tools.map((t) => toolBoxHtml(o, t)).join('')}</ul>
</section>
<p class="article__by">文: ${EDITOR_NAME}（<a href="${o.base}about/">編集方針</a>）</p>
</article>
${related.length ? `<aside class="related" aria-labelledby="related"><h2 id="related">関連記事</h2>${cardsHtml(o, related)}</aside>` : ''}`;
  const url = `${o.siteUrl}${a.slug}/`;
  const image = ogImageFor(o, a.slug);
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'Article',
      headline: a.title,
      description: a.description,
      image: [image],
      datePublished: `${a.published}T09:00:00+09:00`,
      dateModified: `${a.updated}T09:00:00+09:00`,
      inLanguage: 'ja',
      mainEntityOfPage: { '@type': 'WebPage', '@id': url },
      url,
      articleSection: cat.name,
      keywords: [...a.tags, ...a.keywords].join(', '),
      author: { '@type': 'Organization', name: EDITOR_NAME, url: `${o.siteUrl}about/` },
      publisher: publisherLd(o),
    },
    {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: a.faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    },
    breadcrumbLd(o, crumbs),
  ];
  return { path: `${a.slug}/`, title: `${a.title}｜${SITE_NAME}`, description: a.description, kind: 'article', bodyHtml: body, jsonLd, ogImage: image, ogType: 'article', lastmod: a.updated, article: a };
}

export function topPage(o: SiteOpts, all: Article[]): Page {
  const counts = new Map(CATEGORIES.map((c) => [c.id, all.filter((a) => a.category === c.id).length]));
  const tags = tagCounts(all).filter(([, n]) => n >= TAG_INDEX_MIN);
  const body = `<section class="hero">
<h1>Dougubako ガイド</h1>
<p class="hero__lead">計算・書類・画像・PDF の「やり方」を、結論から。消費税の端数処理、源泉徴収、請求書の書き方、PDF の結合、画像の容量を小さくする方法まで、調べものの答えと手順をまとめました。読んだら、そのまま無料ツールで計算・作成できます。</p>
<form class="search" role="search" action="${o.base}" method="get" data-search-form>
<label for="q">記事を探す</label>
<div class="search__row"><input id="q" name="q" type="search" placeholder="例: 消費税 端数、PDF 結合、和暦" autocomplete="off" enterkeyhint="search"><button type="submit">検索</button></div>
<p class="search__status" id="search-status" role="status" aria-live="polite"></p>
</form>
</section>
<nav class="cat-nav" aria-labelledby="cat-nav-title"><h2 id="cat-nav-title" class="sr-only">カテゴリから探す</h2><ul>
${CATEGORIES.map((c) => `<li><a href="${o.base}${categoryPath(c)}" style="--cat:${c.color}">${esc(c.name)}<span>${counts.get(c.id)} 本</span></a></li>`).join('\n')}
</ul></nav>
<section id="articles" class="list" aria-labelledby="articles-title"><h2 id="articles-title">記事一覧<span class="list__count">（${all.length} 本）</span></h2>
${cardsHtml(o, all)}
<p class="list__empty" hidden data-empty>該当する記事が見つかりませんでした。言葉を短くするか、<a href="${o.appsRoot}tools/">ツールの一覧</a>から探してください。</p>
</section>
<section class="tags-cloud" aria-labelledby="tags-title"><h2 id="tags-title">タグから探す</h2>
<ul class="tag-list">${tags.map(([t, n]) => `<li><a href="${o.base}${tagPath(t)}">#${esc(t)}<span>${n}</span></a></li>`).join('')}</ul>
</section>`;
  const jsonLd = [
    {
      '@context': 'https://schema.org',
      '@type': 'WebSite',
      name: SITE_NAME,
      url: o.siteUrl,
      inLanguage: 'ja',
      description: TOP_DESCRIPTION,
      publisher: publisherLd(o),
      potentialAction: { '@type': 'SearchAction', target: `${o.siteUrl}?q={search_term_string}`, 'query-input': 'required name=search_term_string' },
    },
    {
      '@context': 'https://schema.org',
      '@type': 'ItemList',
      itemListElement: all.map((a, i) => ({ '@type': 'ListItem', position: i + 1, url: `${o.siteUrl}${a.slug}/`, name: a.title })),
    },
  ];
  return { path: '', title: TOP_TITLE, description: TOP_DESCRIPTION, kind: 'top', bodyHtml: body, jsonLd, ogImage: ogImageFor(o), ogType: 'website', lastmod: all[0]?.updated ?? o.buildDate };
}

export function categoryPage(o: SiteOpts, c: Category, all: Article[]): Page {
  const list = all.filter((a) => a.category === c.id);
  const crumbs: Crumb[] = [
    { name: SITE_NAME, path: '' },
    { name: c.name, path: categoryPath(c) },
  ];
  const body = `${breadcrumbHtml(o, crumbs)}
<section class="list" aria-labelledby="list-title">
<h1 id="list-title" style="--cat:${c.color}" class="list__h1">${esc(c.h1)}</h1>
<p class="list__lead">${esc(c.lead)}</p>
${cardsHtml(o, list, 'h2')}
<p class="list__more"><a href="${o.appsRoot}tools/${c.id}/">「${esc(c.name)}」の無料ツールをまとめて見る（Dougubako）</a></p>
</section>`;
  return {
    path: categoryPath(c),
    title: `${c.h1}の記事一覧（${list.length} 本）｜${SITE_NAME}`,
    description: `${c.lead}`.slice(0, 120),
    kind: 'category',
    bodyHtml: body,
    jsonLd: [
      breadcrumbLd(o, crumbs),
      { '@context': 'https://schema.org', '@type': 'CollectionPage', name: c.h1, url: `${o.siteUrl}${categoryPath(c)}`, inLanguage: 'ja', hasPart: list.map((a) => ({ '@type': 'Article', headline: a.title, url: `${o.siteUrl}${a.slug}/` })) },
    ],
    ogImage: ogImageFor(o),
    ogType: 'website',
    lastmod: list[0]?.updated ?? o.buildDate,
  };
}

export function tagPage(o: SiteOpts, tag: string, all: Article[]): Page {
  const list = all.filter((a) => a.tags.includes(tag));
  const crumbs: Crumb[] = [
    { name: SITE_NAME, path: '' },
    { name: `#${tag}`, path: tagPath(tag) },
  ];
  const body = `${breadcrumbHtml(o, crumbs)}
<section class="list" aria-labelledby="list-title">
<h1 id="list-title" class="list__h1">「${esc(tag)}」の記事（${list.length} 本）</h1>
${cardsHtml(o, list, 'h2')}
<p class="list__more"><a href="${o.base}#articles">すべての記事を見る</a></p>
</section>`;
  return {
    path: tagPath(tag),
    title: `「${tag}」の記事一覧｜${SITE_NAME}`,
    description: `「${tag}」に関する記事の一覧です。${list.map((a) => a.title.split('｜')[0]).join('、')}。`.slice(0, 150),
    kind: 'tag',
    bodyHtml: body,
    jsonLd: [breadcrumbLd(o, crumbs)],
    ogImage: ogImageFor(o),
    ogType: 'website',
    noindex: list.length < TAG_INDEX_MIN,
    lastmod: list[0]?.updated ?? o.buildDate,
  };
}

function simplePage(o: SiteOpts, path: string, kind: Page['kind'], h1: string, title: string, description: string, inner: string): Page {
  const crumbs: Crumb[] = [
    { name: SITE_NAME, path: '' },
    { name: h1, path },
  ];
  return {
    path,
    title,
    description,
    kind,
    bodyHtml: `${breadcrumbHtml(o, crumbs)}<article class="article legal"><h1>${esc(h1)}</h1>${inner}</article>`,
    jsonLd: [breadcrumbLd(o, crumbs)],
    ogImage: ogImageFor(o),
    ogType: 'website',
    lastmod: o.buildDate,
  };
}

const contactLine = (o: SiteOpts) =>
  o.email ? `<a href="${esc(mailtoHref(o.email, MAIL_SUBJECT))}">メールでのお問い合わせ</a>` : '準備中（【連絡先】）';

export function aboutPage(o: SiteOpts, all: Article[]): Page {
  const inner = `<div class="prose">
<p>Dougubako ガイドは、無料の Web ツール集「<a href="${o.appsRoot}tools/">Dougubako</a>」の使い方と、計算・書類・画像・PDF などの「やり方」を説明する記事のサイトです。現在 ${all.length} 本の記事があります。</p>
<h2>編集方針</h2>
<ul>
<li>検索した人の疑問に、最初の段落で答えます。そのあとに手順・表・よくある間違いを説明します。</li>
<li>税率・法律・制度は、官公庁などの一次情報を確認し、記事中に出典の名前と確認した時点を書きます。確認できない値や、改正が予定されている内容は断定しません。</li>
<li>計算例は編集部で計算し、検算しています。アプリの操作手順は、執筆時点の画面にもとづきます。</li>
<li>誇張した表現（「絶対」「必ず」など）や、ほかのサイトの文章の転載はしません。</li>
<li>記事の中で紹介するツールは、Dougubako の無料ツールです。入力した内容やファイルは、それぞれのツールのブラウザの中だけで処理されます。</li>
</ul>
<h2>まちがいを見つけたら</h2>
<p>内容の誤りや古くなった情報に気づいたら、${contactLine(o)}からお知らせください。確認のうえ、記事を直して更新日を改めます。</p>
<h2>運営者</h2>
<p>運営者: ${OPERATOR_PLACEHOLDER}<br>文: ${EDITOR_NAME}</p>
</div>`;
  return simplePage(o, 'about/', 'about', 'このサイトについて・編集方針', `このサイトについて・編集方針｜${SITE_NAME}`, `${SITE_NAME}の編集方針（出典の確認・計算例の検算・誇張しない）と運営者について。`, inner);
}

export function termsPage(o: SiteOpts): Page {
  const inner = `<div class="prose">
<p class="legal__note">この規約は雛形です。運営者名などは公開前に確定させます。</p>
<p>この利用規約（以下「本規約」）は、${OPERATOR_PLACEHOLDER}（以下「運営者」）が提供する「${SITE_NAME}」（以下「本サイト」）の利用条件を定めるものです。本サイトを利用した時点で、本規約に同意したものとみなします。</p>
<h2>1. 本サイトの内容</h2>
<p>本サイトは、計算・書類・画像・PDF などのやり方を説明する記事と、関連する無料ツールへの案内を提供します。記事は作成・更新した時点の情報にもとづく一般的な説明であり、個別の事情に応じた税務・法律その他の専門的な助言ではありません。</p>
<h2>2. 正確性と免責</h2>
<p>運営者は記事の正確性に努めますが、内容の完全性・正確性・最新性を保証しません。税率・制度・各サービスの仕様は変わることがあります。申告・契約・手続きなど重要な判断の前には、出典の最新の情報を確認し、必要に応じて税理士・弁護士などの専門家に相談してください。本サイトの利用によって生じた損害について、運営者は運営者の故意または重過失による場合を除き、責任を負いません。</p>
<h2>3. 禁止事項</h2>
<ul><li>法令または公序良俗に反する行為</li><li>本サイトの運営を妨げる行為（過度な自動アクセスなど）</li><li>記事の全部または大部分を無断で転載・再配布する行為（引用の範囲を除く）</li></ul>
<h2>4. 著作権</h2>
<p>記事の文章・表・画像の著作権は、運営者または正当な権利者に帰属します。</p>
<h2>5. 外部へのリンク</h2>
<p>出典として掲載した外部サイトの内容について、運営者は責任を負いません。</p>
<h2>6. 規約の変更</h2>
<p>運営者は必要に応じて本規約を変更できます。変更後の規約は、本サイトに掲示した時点から効力を生じます。</p>
<h2>7. 準拠法</h2>
<p>本規約は日本法に準拠します。</p>
<h2>お問い合わせ窓口</h2>
<p>運営者: ${OPERATOR_PLACEHOLDER}<br>連絡先: ${contactLine(o)}</p>
<p>制定日: 2026 年 12 月 1 日</p>
</div>`;
  return simplePage(o, 'terms/', 'legal', '利用規約', `利用規約｜${SITE_NAME}`, `${SITE_NAME}の利用規約です。記事の位置づけ、免責、禁止事項、お問い合わせ窓口について定めています。`, inner);
}

export function privacyPage(o: SiteOpts): Page {
  const inner = `<div class="prose">
<p class="legal__note">このポリシーは雛形です。運営者名などは公開前に確定させます。</p>
<p>${OPERATOR_PLACEHOLDER}（以下「運営者」）は、「${SITE_NAME}」（以下「本サイト」）における利用者の情報の取り扱いを、次のとおり定めます。</p>
<h2>1. 本サイトが集める情報</h2>
<p>本サイトは、記事を読むために利用者の個人情報を入力していただくことはありません。記事の検索は、利用者の端末のブラウザの中だけで行い、検索した言葉を運営者や第三者に送信しません。</p>
<h2>2. アクセス解析・広告・Cookie</h2>
<p>現在、本サイトはアクセス解析ツール・広告・Cookie を利用していません。利用を始める場合は、本ポリシーを改定してお知らせします。なお、本サイトを配信するホスティング事業者が、アクセスログ（IP アドレスなど）を記録する場合があります。</p>
<h2>3. 外部サイトへのリンク</h2>
<p>出典として外部サイトへのリンクを掲載しています。リンク先での情報の取り扱いは、それぞれのサイトの方針に従います。</p>
<h2>4. お問い合わせで受け取る情報</h2>
<p>メールでお問い合わせをいただいた場合、メールアドレスと本文を、返信と記事の修正のためにだけ利用します。法令に基づく場合を除き、本人の同意なく第三者に提供しません。</p>
<h2>5. 改定</h2>
<p>本ポリシーは必要に応じて改定し、本サイトに掲示した時点から効力を生じます。</p>
<h2>お問い合わせ窓口</h2>
<p>運営者: ${OPERATOR_PLACEHOLDER}<br>連絡先: ${contactLine(o)}</p>
<p>制定日: 2026 年 12 月 1 日</p>
</div>`;
  return simplePage(o, 'privacy/', 'legal', 'プライバシーポリシー', `プライバシーポリシー｜${SITE_NAME}`, `${SITE_NAME}のプライバシーポリシーです。記事の検索は端末の中だけで行い、アクセス解析・広告・Cookie は使っていません。`, inner);
}

export function notFoundPage(o: SiteOpts, all: Article[]): Page {
  const body = `<section class="list"><h1 class="list__h1">ページが見つかりません</h1>
<p class="list__lead">URL が変わったか、記事が削除された可能性があります。<a href="${o.base}">ガイドのトップ</a>から探すか、新しい記事をご覧ください。</p>
${cardsHtml(o, all.slice(0, 6), 'h2')}</section>`;
  return { path: '404.html', title: `ページが見つかりません｜${SITE_NAME}`, description: TOP_DESCRIPTION, kind: '404', bodyHtml: body, jsonLd: [], ogImage: ogImageFor(o), ogType: 'website', noindex: true, lastmod: o.buildDate };
}

/** サイトのすべてのページ（404 を含む） */
export function buildPages(o: SiteOpts, all: Article[]): Page[] {
  const tags = tagCounts(all).map(([t]) => t);
  return [
    topPage(o, all),
    ...all.map((a) => articlePage(o, a, all)),
    ...CATEGORIES.map((c) => categoryPage(o, c, all)),
    ...tags.map((t) => tagPage(o, t, all)),
    aboutPage(o, all),
    termsPage(o),
    privacyPage(o),
    notFoundPage(o, all),
  ];
}

// ───────────────────────── HTML の組み立て

const jsonLdScript = (obj: object) => `<script type="application/ld+json">${JSON.stringify(obj).replace(/</g, '\\u003c')}</script>`;

export function headHtml(o: SiteOpts, p: Page): string {
  const url = p.kind === '404' ? o.siteUrl : o.siteUrl + p.path;
  const noindex = o.noindex || p.noindex;
  return [
    `<title>${esc(p.title)}</title>`,
    `<meta name="description" content="${esc(p.description)}">`,
    noindex ? '<meta name="robots" content="noindex">' : '',
    p.kind === '404' ? '' : `<link rel="canonical" href="${esc(url)}">`,
    `<meta property="og:type" content="${p.ogType}">`,
    `<meta property="og:site_name" content="${SITE_NAME}">`,
    `<meta property="og:title" content="${esc(p.article ? p.article.title : p.title)}">`,
    `<meta property="og:description" content="${esc(p.description)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:image" content="${esc(p.ogImage)}">`,
    '<meta property="og:image:width" content="1200">',
    '<meta property="og:image:height" content="630">',
    '<meta property="og:locale" content="ja_JP">',
    p.article ? `<meta property="article:published_time" content="${p.article.published}T09:00:00+09:00">` : '',
    p.article ? `<meta property="article:modified_time" content="${p.article.updated}T09:00:00+09:00">` : '',
    '<meta name="twitter:card" content="summary_large_image">',
    `<link rel="alternate" type="application/rss+xml" title="${SITE_NAME}" href="${o.siteUrl}feed.xml">`,
    `<link rel="icon" href="${o.base}favicon.svg" type="image/svg+xml">`,
    `<link rel="apple-touch-icon" href="${o.base}apple-touch-icon.png">`,
    '<meta name="theme-color" content="#f6f7f4" media="(prefers-color-scheme: light)">',
    '<meta name="theme-color" content="#14181a" media="(prefers-color-scheme: dark)">',
    ...p.jsonLd.map(jsonLdScript),
  ]
    .filter(Boolean)
    .join('\n');
}

export function renderPage(template: string, p: Page, o: SiteOpts): string {
  const body = `${headerHtml(o)}\n<main id="main" class="wrap main main--${p.kind}">\n${p.bodyHtml}\n</main>\n${footerHtml(o)}`;
  return template.replace('<!--HEAD-->', () => headHtml(o, p)).replace('<!--BODY-->', () => body);
}

export function sitemapXml(o: SiteOpts, pages: Page[]): string {
  const urls = pages
    .filter((p) => p.kind !== '404' && !p.noindex)
    .map((p) => {
      const pr = p.kind === 'top' ? '1.0' : p.kind === 'article' ? '0.8' : p.kind === 'category' ? '0.6' : p.kind === 'tag' ? '0.4' : '0.3';
      return `  <url>\n    <loc>${esc(o.siteUrl + p.path)}</loc>\n    <lastmod>${p.lastmod}</lastmod>\n    <priority>${pr}</priority>\n  </url>`;
    });
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls.join('\n')}\n</urlset>\n`;
}

export function robotsTxt(o: SiteOpts): string {
  if (o.noindex) return 'User-agent: *\nDisallow: /\n';
  return `User-agent: *\nAllow: /\n\nSitemap: ${o.siteUrl}sitemap.xml\n`;
}

/** 2026-12-01 → RFC 822（日本時間 9:00） */
export function rfc822(d: string): string {
  const dt = new Date(`${d}T09:00:00+09:00`);
  return dt.toUTCString().replace('GMT', '+0000');
}

export function rssXml(o: SiteOpts, all: Article[]): string {
  const items = [...all]
    .sort((a, b) => b.published.localeCompare(a.published) || b.updated.localeCompare(a.updated) || a.slug.localeCompare(b.slug))
    .slice(0, 50)
    .map((a) => {
      const url = `${o.siteUrl}${a.slug}/`;
      return `    <item>\n      <title>${esc(a.title)}</title>\n      <link>${esc(url)}</link>\n      <guid isPermaLink="true">${esc(url)}</guid>\n      <description>${esc(a.description)}</description>\n      <category>${esc(categoryById(a.category)!.name)}</category>\n      <pubDate>${rfc822(a.published)}</pubDate>\n    </item>`;
    });
  const last = all.map((a) => a.updated).sort().at(-1) ?? o.buildDate;
  return `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>${SITE_NAME}</title>
    <link>${o.siteUrl}</link>
    <description>${esc(TOP_DESCRIPTION)}</description>
    <language>ja</language>
    <lastBuildDate>${rfc822(last)}</lastBuildDate>
    <atom:link href="${o.siteUrl}feed.xml" rel="self" type="application/rss+xml"/>
${items.join('\n')}
  </channel>
</rss>
`;
}
