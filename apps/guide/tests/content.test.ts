/** 記事（content/articles/*.md）の front matter と本文の検査 */
import { describe, expect, it } from 'vitest';
import { CATEGORIES } from '../src/data/categories.ts';
import { loadArticles, parseArticle, plainLength, relatedArticles } from '../src/lib/content.ts';
import { renderMarkdown } from '../src/lib/markdown.ts';

const articles = loadArticles();
const slugs = new Set(articles.map((a) => a.slug));

describe('記事', () => {
  it('30 本以上ある', () => {
    expect(articles.length).toBeGreaterThanOrEqual(30);
  });

  it.each(articles.map((a) => [a.slug, a] as const))('%s: 必須項目と分量', (_s, a) => {
    expect(a.title.length).toBeGreaterThanOrEqual(10);
    expect(a.description.length).toBeGreaterThanOrEqual(60);
    expect(a.faq.length).toBeGreaterThanOrEqual(2);
    expect(a.sources.length).toBeGreaterThanOrEqual(1);
    // 本文の目安は 1,500〜3,000 字（記号・空白・表の罫線を除いた数え方なので、下限は少しゆるめる）
    const len = plainLength(a.body);
    expect(len, `${a.slug}: ${len} 字`).toBeGreaterThanOrEqual(1300);
    expect(len, `${a.slug}: ${len} 字`).toBeLessThanOrEqual(3600);
    // 誇張表現を使わない
    expect(a.body + a.title + a.description).not.toMatch(/絶対に|最強|100%確実|誰でも必ず/);
  });

  it.each(articles.map((a) => [a.slug, a] as const))('%s: 本文がレンダリングでき、目次になる見出しが 3 つ以上ある', (_s, a) => {
    const r = renderMarkdown(a.body, { base: '/g/', appsRoot: '/', slugs }, a.slug);
    expect(r.toc.filter((t) => t.depth === 2).length).toBeGreaterThanOrEqual(3);
    // ツールへの誘導が本文にある
    expect(r.toolRefs.length).toBeGreaterThanOrEqual(1);
  });

  it('タイトルと description は記事ごとに違う', () => {
    expect(new Set(articles.map((a) => a.title)).size).toBe(articles.length);
    expect(new Set(articles.map((a) => a.description)).size).toBe(articles.length);
  });

  it('どのカテゴリにも記事がある', () => {
    for (const c of CATEGORIES) expect(articles.some((a) => a.category === c.id), c.id).toBe(true);
  });

  it('関連記事は自分を含まず、重複しない', () => {
    for (const a of articles) {
      const r = relatedArticles(a, articles);
      expect(r.map((x) => x.slug)).not.toContain(a.slug);
      expect(new Set(r).size).toBe(r.length);
    }
  });
});

describe('front matter の検証', () => {
  const ok = `---
title: テスト用の記事のタイトルです
description: ${'あ'.repeat(80)}
category: okane
tags: [テスト]
keywords: [テスト 検索語]
published: 2026-12-01
updated: 2026-12-01
tools: [sanyo/shohizei/]
sources:
  - name: 国税庁
    as_of: 2026年12月時点
faq:
  - q: 質問1？
    a: 答え1
  - q: 質問2？
    a: 答え2
---
## 見出し
本文
`;
  it('正しい記事は読める', () => {
    const a = parseArticle('test-article', ok);
    expect(a.category).toBe('okane');
    expect(a.published).toBe('2026-12-01');
  });
  it('必須項目が欠けるとファイル名つきでエラー', () => {
    expect(() => parseArticle('x', ok.replace(/^category: okane\n/m, ''))).toThrow(/x\.md[\s\S]*category/);
    expect(() => parseArticle('x', ok.replace(/sources:\n.*\n.*\n/, ''))).toThrow(/sources/);
    expect(() => parseArticle('x', ok.replace('updated: 2026-12-01', 'updated: 2026-11-01'))).toThrow(/updated/);
    expect(() => parseArticle('Bad_Slug', ok)).toThrow(/スラッグ/);
    expect(() => parseArticle('x', ok.replace('## 見出し', '# 見出し'))).toThrow(/H1/);
  });
  it('YAML が壊れているとファイル名つきでエラー', () => {
    expect(() => parseArticle('broken', ok.replace('a: 答え1', 'a: 区切り: コロン'))).toThrow(/broken\.md/);
  });
});
