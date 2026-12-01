/**
 * 記事からツールへのリンクが、実在するページを指しているかを確かめる。
 * 各アプリのソース（sitemap の生成元: apps/<id>/src/site.ts の ALL_PAGES など）を直接読みこんで、
 * このサイトのデータ（src/data/tools.ts）と照合する。
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import { TOOLS, toolById } from '../src/data/tools.ts';
import { loadArticles } from '../src/lib/content.ts';
import { toolHref, toolRefExists } from '../src/lib/links.ts';
import { renderMarkdown } from '../src/lib/markdown.ts';

const APPS = resolve(import.meta.dirname, '../..');
const read = (p: string) => readFileSync(resolve(APPS, p), 'utf8');

/** 各アプリの sitemap に載るページのパス（法務ページを除く） */
async function actualPages(id: string): Promise<string[]> {
  switch (id) {
    case 'mojikazoe':
    case 'hizuke':
    case 'sanyo':
    case 'chijimi':
    case 'qrin':
    case 'tojiru':
    case 'hiroba':
    case 'kujibiki':
    case 'hakaru':
    case 'iro':
    case 'tatan':
    case 'tokei': {
      const m = (await import(resolve(APPS, `${id}/src/site.ts`))) as { ALL_PAGES: { path: string }[] };
      return m.ALL_PAGES.map((p) => p.path);
    }
    case 'freelance-docs': {
      const m = (await import(resolve(APPS, 'freelance-docs/scripts/pages.mjs'))) as { ALL_PAGES: { path: string }[] };
      return m.ALL_PAGES.map((p) => p.path);
    }
    case 'tools': {
      const m = (await import(resolve(APPS, 'dougubako/src/data/categories.ts'))) as { CATEGORIES: { path: string }[] };
      return ['', ...m.CATEGORIES.map((c) => c.path)];
    }
    case 'tatekae':
      // tatekae の sitemap はトップと規約だけ（src/site.ts）
      expect(read('tatekae/src/site.ts')).not.toMatch(/export const LANDINGS/);
      return [''];
    case 'inbound-signs':
      expect(read('inbound-signs/scripts/lib/static.mjs')).toMatch(/\['', \.\.\.LEGAL_PAGES\]/);
      return [''];
    case 'shindan': {
      const pages = read('shindan/src/lib/staticPages.ts');
      expect(pages).toContain('`${prefix}types/`');
      const { QUIZZES, quizPrefix } = (await import(resolve(APPS, 'shindan/src/quizzes/index.ts'))) as {
        QUIZZES: { slug: string; locale: string }[];
        quizPrefix: (q: { slug: string; locale: string }) => string;
      };
      return ['', 'types/', ...QUIZZES.map(quizPrefix)];
    }
    default:
      throw new Error(`照合方法が無いアプリ: ${id}`);
  }
}

describe('ツールのデータ（src/data/tools.ts）', () => {
  it.each(TOOLS.map((t) => [t.id, t] as const))('%s: ページが各アプリのソースに実在する', async (id, t) => {
    const actual = await actualPages(id);
    for (const p of t.pages) expect(actual, `${id}/${p.path}`).toContain(p.path);
  });

  it('GitHub Pages に配置される Web アプリはすべて載っている', () => {
    const wf = readFileSync(resolve(APPS, '../.github/workflows/hourly.yml'), 'utf8');
    // guide 自身はツールではないので対象外
    const deployed = (wf.match(/for app in ([^;]+);/)?.[1] ?? '').trim().split(/\s+/).filter((id) => id !== 'guide');
    for (const id of deployed) expect(toolById(id), id).toBeDefined();
  });
});

describe('記事からのリンク', () => {
  const articles = loadArticles();
  const slugs = new Set(articles.map((a) => a.slug));

  it.each(articles.map((a) => [a.slug, a] as const))('%s: tool:・article: の宛先が実在する', async (_s, a) => {
    const r = renderMarkdown(a.body, { base: '/g/', appsRoot: '/', slugs }, a.slug);
    const refs = [...new Set([...a.tools, ...r.toolRefs])];
    for (const ref of refs) {
      expect(toolRefExists(ref), ref).toBe(true);
      const [app, ...rest] = ref.split('/');
      const path = rest.join('/');
      expect(await actualPages(app), ref).toContain(path);
    }
    for (const s of [...r.articleRefs, ...(a.related ?? [])]) expect(slugs.has(s), s).toBe(true);
  });

  it('各 Web ツールに誘導する記事が 2 本以上ある', () => {
    for (const id of ['mojikazoe', 'hizuke', 'sanyo', 'chijimi', 'qrin', 'tojiru', 'freelance-docs', 'inbound-signs', 'tatekae', 'shindan']) {
      const n = articles.filter((a) => a.tools.some((t) => t.startsWith(`${id}/`))).length;
      expect(n, id).toBeGreaterThanOrEqual(2);
    }
  });

  it('リンクの URL はアプリのルートの下', () => {
    expect(toolHref('sanyo/shohizei/', '/bosai_site/')).toBe('/bosai_site/sanyo/shohizei/');
    expect(toolHref('tatekae/', '/bosai_site/')).toBe('/bosai_site/tatekae/');
    expect(toolHref('tools/desktop/', '/bosai_site/')).toBe('/bosai_site/tools/desktop/');
  });

  it('存在しない宛先はレンダリングでエラーになる', () => {
    expect(() => renderMarkdown('[x](tool:sanyo/nai/)', { base: '/', appsRoot: '/', slugs }, 't')).toThrow(/存在しないツール/);
    expect(() => renderMarkdown('[x](article:nai)', { base: '/', appsRoot: '/', slugs }, 't')).toThrow(/存在しない記事/);
    expect(() => renderMarkdown('[x](https://example.com/)', { base: '/', appsRoot: '/', slugs }, 't')).toThrow(/外部/);
    expect(() => renderMarkdown('::tool nai/ 開く', { base: '/', appsRoot: '/', slugs }, 't')).toThrow(/::tool/);
  });
});
