/**
 * サイトの文言と SEO 用のデータ。vite.config.ts（ビルド時の HTML 生成）とアプリの両方から使う。
 * ここは DOM に触れない純粋なデータと関数だけにする。
 * 連絡先メールアドレスはソースに書かず、ビルド時の環境変数 VITE_CONTACT_EMAIL から渡す。
 */
import { DEFAULT_APPS_ROOT, otherToolsSectionHtml, withOtherTools } from './otherTools.ts';
export const APP_NAME = 'Tatekae';
export const DEFAULT_SITE_URL = 'https://bubbleman3333.github.io/bosai_site/tatekae/';
export const TITLE = 'Tatekae（たてかえ）｜割り勘・立替の精算をかんたん計算するアプリ';
export const DESCRIPTION =
  '旅行・飲み会・同居の「誰がいくら立て替えたか」を記録して、誰が誰にいくら払えば終わるかを最少の送金回数で計算する無料の割り勘アプリ。ログイン不要、端数の負担者や比率・金額指定、外貨にも対応。LINE で URL を送るだけで共有できます。';
export const OPERATOR_PLACEHOLDER = '【運営者名】';
export const CONTACT_PLACEHOLDER = '【連絡先】';

export const FAQ: Array<{ q: string; a: string }> = [
  {
    q: '無料で使えますか？ 登録は必要ですか？',
    a: '無料で使えます。会員登録やログインは不要で、ページを開いてすぐにグループを作れます。無料版はグループを 3 つまで保存できます。',
  },
  {
    q: '割り勘の端数（1 円単位の余り）はどうなりますか？',
    a: '割り切れない端数は、初期設定では立て替えた人が負担します。グループの設定で「指定した人」や「自動でなるべく均等に」に変えられ、立替ごとにも変更できます。10 円単位・100 円単位で切りのよい金額にすることもできます。',
  },
  {
    q: '「最少の送金回数」とはどういう意味ですか？',
    a: '全員の貸し借りを差し引きしたうえで、精算が終わるまでの送金の回数がいちばん少なくなる組み合わせを計算します。たとえば 4 人で 2 組の貸し借りがちょうど打ち消し合うときは 2 回で終わります。',
  },
  {
    q: '金額や割合を人によって変えられますか？',
    a: 'できます。均等割りのほか、「Aさん 2,000 円・Bさん 3,000 円」のような金額指定と、「2:1:1」のような比率指定に対応しています。お酒を飲んだ人だけ多めに、といった割り勘にも使えます。',
  },
  {
    q: '海外旅行で外貨の立替も記録できますか？',
    a: 'できます。グループに通貨と換算レート（例: 1 USD = 150 円）を手入力しておくと、ドルやウォンで記録した立替も円に換算して精算します。',
  },
  {
    q: '友だちとどうやって共有しますか？',
    a: '精算画面の「LINE で送る」や「URL をコピー」を使います。URL にはグループの内容が圧縮して入っていて、開いた人は自分の端末に取り込めます。サーバーにデータを預けないので、URL を知っている人だけが内容を見られます。',
  },
  {
    q: 'データはどこに保存されますか？',
    a: 'お使いのブラウザの中（localStorage）だけに保存され、運営者のサーバーには送られません。ブラウザのデータを消すと記録も消えるため、大事な記録は共有 URL を控えておくと安心です。',
  },
  {
    q: 'Pro 版では何ができますか？',
    a: 'Pro 版（準備中）では、グループ数の上限がなくなり、明細を CSV で書き出せるようになる予定です。提供開始のお知らせを受け取りたい方は、アプリ内の「事前登録」からご連絡ください。',
  },
];

export const HOWTO: Array<{ name: string; text: string }> = [
  { name: 'グループを作る', text: '「旅行」「飲み会」などのグループ名と、参加するメンバーの名前を入れます。ログインは不要です。' },
  { name: '立替を記録する', text: '払った人・金額・対象のメンバーを入れます。均等割り・金額指定・比率指定から選べます。' },
  { name: '精算結果を見る', text: '「誰が誰にいくら払えば終わるか」が最少の送金回数で表示されます。払い終えたら「精算済み」にチェック。' },
  { name: 'LINE で共有する', text: '共有文と URL を LINE に送れば、みんなが同じ精算結果を確認でき、自分の端末にも取り込めます。' },
];

export const USE_CASES: Array<{ title: string; text: string }> = [
  { title: '旅行', text: 'ホテル代は A さん、レンタカーは B さん…とバラバラに払っても、最後にまとめて精算。外貨にも対応。' },
  { title: '飲み会・サークル', text: '幹事が立て替えた会費を、飲んだ人は多め・学生は少なめなど比率で割り勘。100 円単位にも。' },
  { title: '同居・共働き夫婦', text: '家賃・食費・日用品の立替をためておいて、月末に「どちらがいくら払うか」をひと目で。' },
];

export function normalizeSiteUrl(url: string | undefined): string {
  const u = (url || DEFAULT_SITE_URL).trim();
  return u.endsWith('/') ? u : `${u}/`;
}

export function normalizeBase(base: string): string {
  if (base === './' || base === '') return './';
  let b = base.startsWith('/') ? base : `/${base}`;
  if (!b.endsWith('/')) b += '/';
  return b;
}

export function mailtoHref(email: string, subject: string): string {
  return email ? `mailto:${email}?subject=${encodeURIComponent(subject)}` : '';
}

/** 静的に書き出すページ（sitemap に載せる） */
export const PAGES = [
  { path: '', title: TITLE, description: DESCRIPTION, priority: '1.0' },
  { path: 'terms/', title: `利用規約｜${APP_NAME}（たてかえ）`, description: 'Tatekae（たてかえ）の利用規約です。', priority: '0.3' },
  {
    path: 'privacy/',
    title: `プライバシーポリシー｜${APP_NAME}（たてかえ）`,
    description: 'Tatekae（たてかえ）のプライバシーポリシーです。データは端末のブラウザ内にのみ保存されます。',
    priority: '0.3',
  },
] as const;

export function sitemapXml(siteUrl: string, lastmod: string): string {
  const urls = PAGES.map(
    (p) => `  <url>\n    <loc>${siteUrl}${p.path}</loc>\n    <lastmod>${lastmod}</lastmod>\n    <priority>${p.priority}</priority>\n  </url>`,
  ).join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function robotsTxt(siteUrl: string, noindex: boolean): string {
  return noindex ? 'User-agent: *\nDisallow: /\n' : `User-agent: *\nAllow: /\n\nSitemap: ${siteUrl}sitemap.xml\n`;
}

export const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** JSON を <script> に安全に埋めこむ */
const jsonLd = (obj: unknown) => JSON.stringify(obj).replace(/</g, '\\u003c');

/** <head> に入れるタグ（title・canonical・OGP・構造化データ） */
export function headHtml(opts: { siteUrl: string; path: string; title: string; description: string; noindex: boolean; withSchema: boolean }): string {
  const url = opts.siteUrl + opts.path;
  const og = `${opts.siteUrl}og.png`;
  const tags = [
    `<title>${esc(opts.title)}</title>`,
    `<meta name="description" content="${esc(opts.description)}">`,
    `<link rel="canonical" href="${esc(url)}">`,
    opts.noindex ? '<meta name="robots" content="noindex,nofollow">' : '<meta name="robots" content="index,follow,max-image-preview:large">',
    `<meta property="og:type" content="${opts.path ? 'article' : 'website'}">`,
    `<meta property="og:site_name" content="${APP_NAME}（たてかえ）">`,
    `<meta property="og:locale" content="ja_JP">`,
    `<meta property="og:title" content="${esc(opts.title)}">`,
    `<meta property="og:description" content="${esc(opts.description)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:image" content="${esc(og)}">`,
    `<meta property="og:image:width" content="1200">`,
    `<meta property="og:image:height" content="630">`,
    `<meta property="og:image:alt" content="Tatekae（たてかえ）割り勘・立替の精算アプリ">`,
    `<meta name="twitter:card" content="summary_large_image">`,
  ];
  if (opts.withSchema) {
    const app = {
      '@context': 'https://schema.org',
      '@type': 'WebApplication',
      name: `${APP_NAME}（たてかえ）`,
      url: opts.siteUrl,
      description: DESCRIPTION,
      applicationCategory: 'FinanceApplication',
      operatingSystem: 'Web ブラウザ（iOS・Android・PC）',
      inLanguage: 'ja',
      offers: { '@type': 'Offer', price: '0', priceCurrency: 'JPY' },
    };
    const faq = {
      '@context': 'https://schema.org',
      '@type': 'FAQPage',
      mainEntity: FAQ.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
    };
    for (const o of [app, faq]) tags.push(`<script type="application/ld+json">${jsonLd(o)}</script>`);
  }
  return tags.join('\n    ');
}

/** トップの説明セクション（検索エンジンが JS なしでも読める静的 HTML） */
function seoBodyCore(): string {
  const cases = USE_CASES.map((c) => `<li class="usecase"><h3>${esc(c.title)}</h3><p>${esc(c.text)}</p></li>`).join('');
  const steps = HOWTO.map((h) => `<li><h3>${esc(h.name)}</h3><p>${esc(h.text)}</p></li>`).join('');
  const faq = FAQ.map((f) => `<details class="faq-item"><summary>${esc(f.q)}</summary><p>${esc(f.a)}</p></details>`).join('');
  return `<section class="seo-block" aria-labelledby="about-h">
  <h2 id="about-h">割り勘・立替の精算を、最少の送金回数で</h2>
  <p>Tatekae（たてかえ）は、グループで「誰がいくら立て替えたか」を記録して、最後に<strong>誰が誰にいくら払えば終わるか</strong>を計算する割り勘アプリです。全員の貸し借りを差し引きし、送金の回数がいちばん少なくなる組み合わせを出すので、精算の手間が減ります。</p>
  <ul class="usecases">${cases}</ul>
</section>
<section class="seo-block" aria-labelledby="howto-h">
  <h2 id="howto-h">使い方（4 ステップ）</h2>
  <ol class="howto">${steps}</ol>
</section>
<section class="seo-block" aria-labelledby="feature-h">
  <h2 id="feature-h">Tatekae の特長</h2>
  <ul class="features">
    <li><strong>ログイン不要・無料</strong>ページを開いてすぐに使えます。</li>
    <li><strong>端数の負担者を指定</strong>1 円単位の余りを誰が持つか、10 円・100 円単位で丸めるかを選べます。</li>
    <li><strong>金額指定・比率指定</strong>「飲んだ人は 2 倍」などの傾斜をつけた割り勘に。</li>
    <li><strong>外貨に対応</strong>換算レートを入れておけば、旅行先の通貨で記録して円で精算。</li>
    <li><strong>URL で共有</strong>サーバーにデータを預けず、URL に圧縮して LINE で送れます。</li>
    <li><strong>ホーム画面に追加</strong>アプリのように開けて、電波が弱い場所でも記録できます。</li>
  </ul>
</section>
<section class="seo-block" aria-labelledby="faq-h">
  <h2 id="faq-h">よくある質問</h2>
  <div class="faq">${faq}</div>
</section>`;
}

/** 全ページ共通のフッター */
function footerCore(base: string, email: string, year: number): string {
  const mail = mailtoHref(email, '【お問い合わせ】Tatekae');
  const contact = mail ? `<a href="${esc(mail)}">お問い合わせ</a>` : '<span>お問い合わせ（準備中）</span>';
  return `<footer class="site-footer">
  <nav aria-label="サイト情報">
    <ul>
      <li><a href="${base}">トップ</a></li>
      <li>${contact}</li>
      <li><a href="${base}terms/">利用規約</a></li>
      <li><a href="${base}privacy/">プライバシーポリシー</a></li>
    </ul>
  </nav>
  <p class="copy">© ${year} ${OPERATOR_PLACEHOLDER} ／ Tatekae（たてかえ）</p>
</footer>`;
}

/** 法務ページの連絡先表記 */
export function contactHtml(email: string): string {
  const mail = mailtoHref(email, '【お問い合わせ】Tatekae');
  return mail ? `<a href="${esc(mail)}">${esc(email)}</a>（件名「【お問い合わせ】Tatekae」）` : CONTACT_PLACEHOLDER;
}

/** 説明セクション＋ページ下部の「ほかの無料ツール」 */
export function seoBodyHtml(appsRoot: string = DEFAULT_APPS_ROOT): string {
  return `${seoBodyCore()}\n${otherToolsSectionHtml(appsRoot)}`;
}

/** 全ページ共通のフッター（先頭に「ほかの無料ツール」） */
export function footerHtml(base: string, email: string, year: number, appsRoot: string = DEFAULT_APPS_ROOT): string {
  return withOtherTools(footerCore(base, email, year), appsRoot);
}
