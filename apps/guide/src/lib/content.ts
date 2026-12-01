/**
 * 記事（content/articles/*.md）の読みこみと検証。ビルド（vite.config.ts）と単体テストから使う（Node 専用）。
 * front matter の書式は CONTENT_GUIDE.md。
 */
import { readdirSync, readFileSync } from 'node:fs';
import { basename, join, resolve } from 'node:path';
import { parse as parseYaml } from 'yaml';
import { CATEGORIES, type CategoryId } from '../data/categories.ts';

export type Faq = { q: string; a: string };
export type Source = { name: string; as_of: string; url?: string };

export type Article = {
  slug: string;
  title: string;
  description: string;
  category: CategoryId;
  tags: string[];
  keywords: string[];
  published: string;
  updated: string;
  tools: string[];
  sources: Source[];
  faq: Faq[];
  related?: string[];
  /** Markdown の本文（front matter を除く） */
  body: string;
};

export const ARTICLES_DIR = resolve(import.meta.dirname, '../../content/articles');

const SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** front matter と本文に分ける */
export function splitFrontMatter(src: string): { data: Record<string, unknown>; body: string } {
  const m = src.replace(/^﻿/, '').match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?([\s\S]*)$/);
  if (!m) throw new Error('front matter（--- で囲んだ YAML）がありません');
  const data = parseYaml(m[1]) as Record<string, unknown>;
  if (!data || typeof data !== 'object') throw new Error('front matter が空です');
  return { data, body: m[2] };
}

const str = (v: unknown) => (v instanceof Date ? v.toISOString().slice(0, 10) : typeof v === 'string' ? v.trim() : typeof v === 'number' ? String(v) : '');
const strList = (v: unknown) => (Array.isArray(v) ? v.map(str).filter(Boolean) : []);

/** 1 記事を検証して返す。問題があれば、ファイル名つきのエラーを投げる */
export function parseArticle(slug: string, src: string): Article {
  let fm: ReturnType<typeof splitFrontMatter>;
  try {
    fm = splitFrontMatter(src);
  } catch (e) {
    throw new Error(`${slug}.md: front matter を読めません: ${(e as Error).message.split('\n')[0]}`);
  }
  const { data, body } = fm;
  const errors: string[] = [];
  const need = (cond: boolean, msg: string) => {
    if (!cond) errors.push(msg);
  };
  need(SLUG_RE.test(slug), `スラッグ（ファイル名）は半角英小文字・数字・ハイフンだけ: ${slug}`);
  const title = str(data.title);
  const description = str(data.description);
  const category = str(data.category) as CategoryId;
  const published = str(data.published);
  const updated = str(data.updated);
  need(title.length >= 10 && title.length <= 60, `title は 10〜60 字（${title.length} 字）`);
  need(description.length >= 60 && description.length <= 160, `description は 60〜160 字（${description.length} 字）`);
  need(CATEGORIES.some((c) => c.id === category), `category が不正: ${category}`);
  need(DATE_RE.test(published), `published は YYYY-MM-DD: ${published}`);
  need(DATE_RE.test(updated), `updated は YYYY-MM-DD: ${updated}`);
  need(!(DATE_RE.test(published) && DATE_RE.test(updated)) || updated >= published, 'updated は published 以降');
  const tags = strList(data.tags);
  const keywords = strList(data.keywords);
  const tools = strList(data.tools);
  need(tags.length >= 1 && tags.length <= 6, `tags は 1〜6 個（${tags.length} 個）`);
  need(keywords.length >= 1, 'keywords（狙う検索語）が必要');
  need(tools.length >= 1, 'tools（誘導するツール）が必要');
  const sources: Source[] = Array.isArray(data.sources)
    ? (data.sources as Record<string, unknown>[]).map((s) => ({ name: str(s?.name), as_of: str(s?.as_of), ...(str(s?.url) ? { url: str(s?.url) } : {}) }))
    : [];
  need(sources.length >= 1, 'sources（出典）が 1 件以上必要');
  for (const s of sources) {
    need(Boolean(s.name) && Boolean(s.as_of), `出典に name と as_of が必要: ${JSON.stringify(s)}`);
    if (s.url) need(/^https:\/\/[^\s]+$/.test(s.url), `出典の url は https:// で始まる: ${s.url}`);
  }
  const faq: Faq[] = Array.isArray(data.faq) ? (data.faq as Record<string, unknown>[]).map((f) => ({ q: str(f?.q), a: str(f?.a) })) : [];
  need(faq.length >= 2, `faq は 2 問以上（${faq.length} 問）`);
  for (const f of faq) need(Boolean(f.q) && Boolean(f.a), `faq の q と a が必要: ${JSON.stringify(f)}`);
  const related = data.related === undefined ? undefined : strList(data.related);
  need(!/^#\s/m.test(body), '本文に H1（# 見出し）は書かない');
  need(/^##\s/m.test(body), '本文に ## 見出しが必要');
  if (errors.length) throw new Error(`${slug}.md:\n  - ${errors.join('\n  - ')}`);
  return { slug, title, description, category, tags, keywords, published, updated, tools, sources, faq, ...(related ? { related } : {}), body: body.trim() + '\n' };
}

/** すべての記事を、更新日の新しい順（同じなら公開日→タイトル順）で返す */
export function loadArticles(dir = ARTICLES_DIR): Article[] {
  const files = readdirSync(dir).filter((f) => f.endsWith('.md'));
  const list = files.map((f) => parseArticle(basename(f, '.md'), readFileSync(join(dir, f), 'utf8')));
  return sortArticles(list);
}

export function sortArticles(list: Article[]): Article[] {
  return [...list].sort((a, b) => b.updated.localeCompare(a.updated) || b.published.localeCompare(a.published) || a.title.localeCompare(b.title, 'ja'));
}

/** 本文のおおよその文字数（記号・空白・リンク先を除く）。読了時間と文字数チェックに使う */
export function plainLength(md: string): number {
  const text = md
    .replace(/^::tool\s+\S+\s*/gm, '')
    .replace(/\]\([^)]*\)/g, ']')
    .replace(/^\|?[\s:|-]+\|?$/gm, '')
    .replace(/[#>*_`|[\]\-\s]/g, '');
  return [...text].length;
}

/** 関連記事: 明示（related）を優先し、残りはタグ・カテゴリ・ツールの重なりで選ぶ */
export function relatedArticles(a: Article, all: Article[], n = 4): Article[] {
  const others = all.filter((x) => x.slug !== a.slug);
  const picked: Article[] = [];
  for (const s of a.related ?? []) {
    const x = others.find((o) => o.slug === s);
    if (x && !picked.includes(x)) picked.push(x);
  }
  const mainTool = (t: string) => t.split('/')[0];
  const score = (x: Article) =>
    x.tags.filter((t) => a.tags.includes(t)).length * 3 +
    (x.category === a.category ? 2 : 0) +
    x.tools.filter((t) => a.tools.map(mainTool).includes(mainTool(t))).length;
  const rest = others
    .filter((x) => !picked.includes(x))
    .map((x) => ({ x, s: score(x) }))
    .filter((o) => o.s > 0)
    .sort((p, q) => q.s - p.s || q.x.updated.localeCompare(p.x.updated) || p.x.slug.localeCompare(q.x.slug));
  return [...picked, ...rest.map((o) => o.x)].slice(0, n);
}
