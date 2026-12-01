import { describe, expect, it } from 'vitest';
import { EXAMPLES } from '../src/data/examples.ts';
import { ALL_PAGES, LANDINGS, footerHtml, hayamiTable, renderPage, sitemapXml } from '../src/site.ts';
import { OTHER_TOOLS } from '../src/otherTools.ts';
import { readFileSync } from 'node:fs';

describe('ページのデータ', () => {
  it('ランディングは 12〜15 ページで path・id が重ならず、FAQ と手順がある', () => {
    expect(LANDINGS.length).toBeGreaterThanOrEqual(12);
    expect(LANDINGS.length).toBeLessThanOrEqual(15);
    expect(new Set(ALL_PAGES.map((p) => p.path)).size).toBe(ALL_PAGES.length);
    expect(new Set(ALL_PAGES.map((p) => p.id)).size).toBe(ALL_PAGES.length);
    for (const p of ALL_PAGES) {
      expect(p.faq.length, p.id).toBeGreaterThanOrEqual(3);
      expect(p.steps.length).toBeGreaterThanOrEqual(3);
      expect(p.title.length).toBeLessThanOrEqual(80);
      expect(p.description.length).toBeGreaterThan(60);
    }
    for (const path of ['rirekisho/', 'shokumu-keirekisho/', 'gakureki-hayamihyou/', 'shiboudouki/', 'jiko-pr/', 'arubaito/', 'tenshoku/', 'shinsotsu/', 'pdf/', 'shashin/', 'menkyo-shikaku/', 'honnin-kibou/']) {
      expect(LANDINGS.map((l) => l.path)).toContain(path);
    }
  });

  it('文例は種類ごとに十分あり、id は重ならず、置き換える所（【　】）がある', () => {
    expect(new Set(EXAMPLES.map((e) => e.id)).size).toBe(EXAMPLES.length);
    expect(EXAMPLES.filter((e) => e.kind === 'motivation').length).toBeGreaterThanOrEqual(10);
    expect(EXAMPLES.filter((e) => e.kind === 'pr').length).toBeGreaterThanOrEqual(8);
    expect(EXAMPLES.filter((e) => e.kind === 'wish').length).toBeGreaterThanOrEqual(6);
    for (const e of EXAMPLES.filter((x) => x.kind !== 'wish')) expect(e.text, e.id).toMatch(/【[^】]*】/);
  });

  it('静的なページの HTML（見出し・パンくず・FAQ・早見表）', () => {
    const tpl = readFileSync('index.html', 'utf8');
    const p = LANDINGS.find((x) => x.id === 'gakureki-hayamihyou')!;
    const html = renderPage(tpl, p, { siteUrl: 'https://example.com/rireki/', base: '/rireki/', noindex: false });
    expect(html).toContain('<link rel="canonical" href="https://example.com/rireki/gakureki-hayamihyou/">');
    expect(html).toContain('"@type":"FAQPage"');
    expect(html).toContain('"@type":"BreadcrumbList"');
    expect(html).toContain('data-init="tab=hayami"');
    expect(html).toContain('2023年3月（令和5年）');
    expect(hayamiTable(2000, 2001).rows).toHaveLength(2);
    expect(sitemapXml('https://e/', '2026-12-01').match(/<url>/g)).toHaveLength(ALL_PAGES.length + 2);
  });

  it('フッター: 連絡先は環境変数から・ほかの無料ツールは mojikazoe・hizuke・chijimi', () => {
    expect(OTHER_TOOLS.map((t) => t.id)).toEqual(['mojikazoe', 'hizuke', 'chijimi']);
    const f = footerHtml('/r/', '', 2026);
    expect(f).toContain('お問い合わせ（準備中）');
    expect(f).toContain('【運営者名】');
    expect(footerHtml('/r/', 'a@example.com', 2026)).toContain('mailto:a@example.com');
  });
});
