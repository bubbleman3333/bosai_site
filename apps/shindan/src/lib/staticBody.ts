import type { QuizDefinition, TypeDef } from '../quizzes/types.ts';
import { quizPrefix } from '../quizzes/paths.ts';
import { escapeHtml as e } from './ogp.ts';
import { t } from './i18n.ts';

/**
 * ビルド時に #app の中へ書き出す静的な本文（純粋関数）。
 * 画面は JS（Preact）が描くが、検索エンジンや JS が動かない環境でも
 * タイプの説明・あるある・相性・図鑑へのリンクが読めるようにする。
 * JS が動くと main.tsx が中身を消してから描き直す（同じ内容が画面に出る）。
 * root は SITE_URL + BASE（末尾スラッシュあり）。リンクはパスだけにする。
 */
const paths = (root: string, def: QuizDefinition) => {
  const base = new URL(root).pathname + quizPrefix(def);
  return { top: base, types: `${base}types/`, type: (id: string) => `${base}t/${id}/` };
};

const mainSub = (tp: TypeDef, def: QuizDefinition) => {
  const el = Object.fromEntries(def.elements.map((x) => [x.key, x.name]));
  return t(def.ui.mainSub, { main: el[tp.main], sub: el[tp.sub] });
};

/** いきものの絵の代わりの絵文字（画像は JS 側で出す） */
const emoji = (tp: TypeDef) => `<span aria-hidden="true">${e(tp.emoji)}</span>`;

const startCta = (root: string, def: QuizDefinition, text: string) =>
  `<div class="cta"><p>${e(text)}</p><a class="btn btn-primary" href="${e(paths(root, def).top)}">${e(def.ui.ctaButton)}</a></div>`;

/** タイプ紹介ページ（/t/<id>/） */
export function typeBody(tp: TypeDef, root: string, def: QuizDefinition): string {
  const { ui } = def;
  const p = paths(root, def);
  const byId = Object.fromEntries(def.types.map((x) => [x.id, x]));
  const best = byId[tp.best];
  const spark = byId[tp.spark];
  const aruaru = [...tp.aruaru, ...tp.aruaruMore];
  return [
    '<div class="wrap">',
    startCta(root, def, ui.ctaTop),
    '<section class="result-hero">',
    `<p class="you">${e(ui.zukanLabel)}</p>`,
    `<h1>${e(tp.name)}</h1>`,
    `<span class="catch">${e(tp.catch)}</span>`,
    `<p class="muted">${e(mainSub(tp, def))}</p>`,
    '</section>',
    `<section class="panel"><h2 class="section-title">${e(ui.whoTitle)}</h2><p>${e(tp.description)}</p></section>`,
    `<section class="panel"><h2 class="section-title">${e(ui.aruaruTitle)}</h2><ul class="reset aruaru">${aruaru.map((a) => `<li>${e(a)}</li>`).join('')}</ul></section>`,
    '<section class="panel"><dl class="kv">',
    `<div><dt>${e(ui.strength)}</dt><dd>${e(tp.strength)}</dd></div>`,
    `<div><dt>${e(ui.caution)}</dt><dd>${e(tp.caution)}</dd></div>`,
    '</dl>',
    `<div class="advice"><b>${e(ui.advice)}</b><br />${e(tp.advice)}</div>`,
    '</section>',
    `<section class="panel"><h2 class="section-title">${e(ui.matchesTitle)}</h2><div class="match">`,
    `<a href="${e(p.type(best.id))}">${emoji(best)}<span><span class="label">${e(ui.bestLabel)}</span><br /><span class="name">${e(best.name)}</span><br /><span class="why">${e(def.bestReason)}</span></span></a>`,
    `<a href="${e(p.type(spark.id))}">${emoji(spark)}<span><span class="label">${e(ui.sparkLabel)}</span><br /><span class="name">${e(spark.name)}</span><br /><span class="why">${e(tp.sparkReason)}</span></span></a>`,
    '</div></section>',
    typeNav(root, def, tp.id),
    startCta(root, def, ui.ctaBottom),
    '</div>',
  ].join('');
}

/** 全タイプへのリンク（自分以外）と図鑑へのリンク */
function typeNav(root: string, def: QuizDefinition, self?: string): string {
  const p = paths(root, def);
  const items = def.types
    .filter((x) => x.id !== self)
    .map((x) => `<li style="list-style:none"><a href="${e(p.type(x.id))}">${emoji(x)}${e(x.name)}</a></li>`)
    .join('');
  return `<nav class="panel" aria-label="${e(def.ui.allTypesTitle)}"><h2 class="section-title">${e(def.ui.allTypesTitle)}</h2><ul class="reset type-grid">${items}</ul><p><a class="text-link" href="${e(p.types)}">${e(def.ui.zukanLink)} →</a></p></nav>`;
}

/** いきもの図鑑（/types/） */
export function zukanBody(root: string, def: QuizDefinition): string {
  const { ui } = def;
  const p = paths(root, def);
  const list = def.types
    .map(
      (x) =>
        `<li><a href="${e(p.type(x.id))}">${emoji(x)}<span><span class="name">${e(x.name)}</span><span class="catch-line">${e(x.catch)}</span><span class="meta-line">${e(mainSub(x, def))}</span></span></a></li>`,
    )
    .join('');
  return [
    '<div class="wrap">',
    `<section class="result-hero"><p class="you">${e(def.title)}</p><h1>${e(ui.zukanTitle)}</h1><p class="muted">${e(ui.zukanLead)}</p></section>`,
    elementsPanel(def),
    `<ul class="reset zukan-list">${list}</ul>`,
    startCta(root, def, ui.ctaBottom),
    '</div>',
  ].join('');
}

function elementsPanel(def: QuizDefinition): string {
  const { ui } = def;
  const els = def.elements.map((x) => `<li><b>${e(x.name)}</b> <span class="muted">${e(x.meaning)}</span></li>`).join('');
  return `<section class="panel"><h2 class="section-title">${e(ui.elementsTitle)}</h2><p>${e(ui.elementsLeadBefore)}<b>${e(ui.elementsLeadBold)}</b>${e(ui.elementsLeadAfter)}</p><ul class="reset elements-legend">${els}</ul></section>`;
}

/** トップ（/） */
export function topBody(root: string, def: QuizDefinition): string {
  return [
    `<section class="hero"><span class="kicker">${e(def.meta)}</span><h1>${e(def.title)}</h1><p class="lead">${e(def.tagline)}</p></section>`,
    '<div class="wrap">',
    elementsPanel(def),
    typeNav(root, def),
    '</div>',
  ].join('');
}
