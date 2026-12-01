import type { QuizDefinition } from '../quizzes/types.ts';
import { DEFAULT_LOCALE, QUIZZES, quizPrefix } from '../quizzes/index.ts';
import { pairMeta, renderHtml, topMeta, typeMeta, zukanMeta, type PageMeta } from './ogp.ts';
import { allPairs, pairOf } from './pair.ts';
import { LEGAL_PAGES } from '../data/legal.ts';
import { DEFAULT_SITE_URL, hasPlaceholders, siteConfigFrom, SITE_NAME } from '../data/site.ts';
import { OSHIKATSU_JA } from '../quizzes/oshikatsu/ja.ts';
import { articleJsonLd, buildAdsTxt, buildRobots, buildSitemap, websiteJsonLd, type SitemapEntry } from './seo.ts';
import { t } from './i18n.ts';
import { topBody, typeBody, zukanBody } from './staticBody.ts';

type Alt = { hreflang: string; href: string };

/**
 * ビルド時に書き出す静的ファイル（dist/ からの相対パス → 内容）を作る。純粋関数。
 * root は SITE_URL + BASE（末尾スラッシュあり）。
 */
export function buildStaticPages(
  template: string,
  root: string,
  env: Record<string, string> = {},
  quizzes: QuizDefinition[] = QUIZZES,
) {
  const files: Record<string, string> = {};
  const warnings: string[] = [];
  const sitemap: SitemapEntry[] = [];
  const cfg = siteConfigFrom(env);

  /** 同じ診断の全言語で、同じ相対パスのページ（hreflang） */
  const alternates = (def: QuizDefinition, rel: string): Alt[] => {
    const langs = quizzes.filter((q) => q.slug === def.slug);
    if (langs.length < 2) return [];
    const alts: Alt[] = langs.map((q) => ({ hreflang: q.locale, href: `${root}${quizPrefix(q)}${rel}` }));
    const dflt = langs.find((q) => q.locale === DEFAULT_LOCALE);
    if (dflt) alts.push({ hreflang: 'x-default', href: `${root}${quizPrefix(dflt)}${rel}` });
    return alts;
  };

  const page = (path: string, meta: PageMeta, inSitemap: boolean, alts: Alt[] = []) => {
    files[`${path}index.html`] = renderHtml(template, { ...meta, alternates: alts.length ? alts : undefined });
    if (inSitemap) sitemap.push({ loc: meta.url, alternates: alts.length ? alts : undefined });
  };

  for (const def of quizzes) {
    const prefix = quizPrefix(def);
    // 運営者名が仮の文字のままなら構造化データに入れない
    const publisher = hasPlaceholders(cfg) ? undefined : cfg.operatorName;

    const top = topMeta(root, def);
    page(prefix, { ...top, body: topBody(root, def), jsonLd: websiteJsonLd({ name: def.title, url: top.url, description: top.description, inLanguage: def.ui.htmlLang }) }, true, alternates(def, ''));
    page(`${prefix}types/`, { ...zukanMeta(root, def), body: zukanBody(root, def) }, true, alternates(def, 'types/'));
    for (const type of def.types) {
      const m = typeMeta(type, root, def);
      page(
        `${prefix}t/${type.id}/`,
        { ...m, body: typeBody(type, root, def), jsonLd: articleJsonLd({ headline: m.title, description: m.description, url: m.url, image: m.image, inLanguage: def.ui.htmlLang, publisher }) },
        true,
        alternates(def, `t/${type.id}/`),
      );
    }
    const byId = Object.fromEntries(def.types.map((tp) => [tp.id, tp]));
    for (const [a, b] of allPairs(def)) {
      // 相性ページは noindex・sitemap に入れない
      page(`${prefix}pair/${a}_${b}/`, pairMeta(byId[a], byId[b], pairOf(a, b, def), root, def), false, alternates(def, `pair/${a}_${b}/`));
    }
  }

  // 法務ページ（日本語のみ）
  for (const [p, m] of Object.entries(LEGAL_PAGES)) {
    page(`${p}/`, { ...topMeta(root, OSHIKATSU_JA), title: `${m.title}｜${SITE_NAME}`, description: m.description, url: `${root}${p}/` }, true);
  }

  // 404（Cloudflare Pages は最上位に 404.html があると、無いパスを 404 ステータスで返す）
  files['404.html'] = renderHtml(template, {
    ...topMeta(root, OSHIKATSU_JA),
    title: t(OSHIKATSU_JA.ui.metaTitleNotFound, { site: SITE_NAME }),
    robots: 'noindex',
    canonical: false,
  });

  // ads.txt は AdSense を使うときだけ
  if (cfg.adsenseClient) files['ads.txt'] = buildAdsTxt(cfg.adsenseClient);

  files['sitemap.xml'] = buildSitemap(sitemap);
  files['robots.txt'] = buildRobots(root);

  // 本番ビルド（VITE_SITE_URL が既定値でない）で仮の文字が残っていたら警告
  if (!root.startsWith(DEFAULT_SITE_URL) && hasPlaceholders(cfg)) {
    warnings.push('運営者名またはお問い合わせ先が仮の文字のままです（VITE_OPERATOR_NAME / VITE_CONTACT_URL）。規約・ポリシーに「雛形です」と表示されます。');
  }
  return { files, warnings };
}
