import { describe, expect, it } from 'vitest';
import { ALL_PAGES, LANDINGS, TOP, headHtml, renderPage, sitemapXml } from '../src/site.ts';
import { clearAll, normalizeRecords, normalizeSave, normalizeSettings } from '../src/lib/storage.ts';
import { newCareer, dayOf } from '../src/sim/career.ts';

describe('ページの定義', () => {
  it('title・description・パスは重複しない。長さは検索結果に収まる範囲', () => {
    expect(new Set(ALL_PAGES.map((p) => p.title)).size).toBe(ALL_PAGES.length);
    expect(new Set(ALL_PAGES.map((p) => p.description)).size).toBe(ALL_PAGES.length);
    expect(new Set(ALL_PAGES.map((p) => p.path)).size).toBe(ALL_PAGES.length);
    for (const p of ALL_PAGES) {
      expect(p.title.length, p.id).toBeLessThanOrEqual(60);
      expect(p.description.length, p.id).toBeGreaterThanOrEqual(70);
      expect(p.description.length, p.id).toBeLessThanOrEqual(180);
      expect(p.sections.length, p.id).toBeGreaterThanOrEqual(2);
      expect(p.steps.length, p.id).toBeGreaterThanOrEqual(3);
      expect(p.faq.length, p.id).toBeGreaterThanOrEqual(4);
      expect(new Set(p.faq.map((f) => f.q)).size, p.id).toBe(p.faq.length);
    }
    expect(LANDINGS).toHaveLength(7);
  });
  it('構造化データとプレースホルダーの差しこみ', () => {
    const head = headHtml({ siteUrl: 'https://example.com/genba/', path: '', title: TOP.title, description: TOP.description, noindex: false, page: TOP });
    expect(head).toContain('"VideoGame"');
    expect(head).toContain('https://example.com/genba/og.jpg');
    const html = renderPage('<!--HEAD--><div id="app" data-page="top"></div><!--HERO--><!--SEO_BODY-->', LANDINGS[0], { siteUrl: 'https://example.com/genba/', base: '/genba/', noindex: true });
    expect(html).toContain('data-page="asobikata" data-tab="how"');
    expect(html).toContain('noindex');
    expect(html).not.toContain('<!--');
    expect(sitemapXml('https://example.com/genba/', '2026-12-14').match(/<url>/g)).toHaveLength(ALL_PAGES.length + 2);
  });
  it('ソースにメールアドレスを書いていない', () => {
    expect(JSON.stringify(ALL_PAGES)).not.toMatch(/[\w.+-]+@[\w-]+\.[a-z]{2,}/i);
  });
});

describe('保存した値の読みこみ', () => {
  it('壊れた設定・記録・途中経過は使わない', () => {
    expect(normalizeSettings({ pace: 'x', sound: false })).toEqual({ pace: 'calm', sound: false, flat: false, rush: true });
    expect(normalizeSettings(null)).toEqual({ pace: 'calm', sound: true, flat: false, rush: true });
    expect(normalizeRecords({ days: 3, best: 999, bestTitle: 1 })).toEqual({ days: 3, best: 100, bestTitle: '', maxLv: 0, maxMonth: 0, notes: [], ends: [] });
    const career = newCareer('mid', 'web');
    const day = dayOf(career, 1);
    expect(normalizeSave(JSON.parse(JSON.stringify({ v: 1, career, day })))).toEqual({ v: 1, career, day });
    expect(normalizeSave({ v: 1, career, day: { v: 1 } })!.day).toBeNull();
    expect(normalizeSave({ v: 1, career: { ...career, person: 'x' } })).toBeNull();
    expect(normalizeSave('壊れた値')).toBeNull();
    expect(() => clearAll()).not.toThrow();
  });
  it('出典つきのページには、https のリンクがある', () => {
    for (const p of ALL_PAGES) for (const s of p.sources ?? []) expect(s.url).toMatch(/^https:\/\//);
    expect(LANDINGS.find((p) => p.id === 'ai')!.sources!.length).toBeGreaterThanOrEqual(4);
  });
});
