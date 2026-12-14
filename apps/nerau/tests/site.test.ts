import { describe, expect, it } from 'vitest';
import { ALL_PAGES, LANDINGS, TOP, headHtml, renderPage, sitemapXml } from '../src/site.ts';
import { clearRecords, formatTime, normalizeRecords, normalizeSettings } from '../src/lib/storage.ts';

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
    expect(LANDINGS).toHaveLength(10);
  });
  it('構造化データとプレースホルダーの差しこみ', () => {
    const head = headHtml({ siteUrl: 'https://example.com/nerau/', path: '', title: TOP.title, description: TOP.description, noindex: false, page: TOP });
    expect(head).toContain('"VideoGame"');
    expect(head).toContain('https://example.com/nerau/og.jpg');
    const html = renderPage('<!--HEAD--><div id="app" data-page="top"></div><!--HERO--><!--SEO_BODY-->', LANDINGS[0], { siteUrl: 'https://example.com/nerau/', base: '/nerau/', noindex: true });
    expect(html).toContain('data-page="asobikata" data-tab="how" data-device="mouse"');
    expect(html).toContain('noindex');
    expect(html).not.toContain('<!--');
    expect(sitemapXml('https://example.com/nerau/', '2026-12-14').match(/<url>/g)).toHaveLength(ALL_PAGES.length + 2);
  });
  it('ソースにメールアドレスを書いていない', () => {
    expect(JSON.stringify(ALL_PAGES)).not.toMatch(/[\w.+-]+@[\w-]+\.[a-z]{2,}/i);
  });
});

describe('保存した値の読みこみ', () => {
  it('壊れた設定は既定に戻し、範囲に収める', () => {
    const s = normalizeSettings({ sensitivity: 99, fov: 'x', quality: 'best', master: -1, difficulty: 'hard' });
    expect(s.sensitivity).toBe(3);
    expect(s.fov).toBe(74);
    expect(s.quality).toBe('auto');
    expect(s.master).toBe(0);
    expect(s.difficulty).toBe('hard');
    expect(normalizeSettings(null).damageNumbers).toBe(true);
  });
  it('記録の読みこみと時間の表示', () => {
    const r = normalizeRecords({ runs: 2, kills: 30, best: { normal: { score: 1200, wave: 3, kills: 20, time: 95, date: '2026-12-14T00:00' }, x: 1 } });
    expect(r.best.normal).toEqual({ score: 1200, wave: 3, kills: 20, time: 95, date: '2026-12-14' });
    expect(r.best.easy).toBeUndefined();
    expect(normalizeRecords('壊れた値')).toEqual({ best: {}, runs: 0, kills: 0 });
    expect(formatTime(95)).toBe('1:35');
    expect(() => clearRecords()).not.toThrow();
  });
});
