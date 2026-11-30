import { describe, expect, it } from 'vitest';
import { SIZES, parseParams } from '../src/core/params';
import { layout } from '../src/core/render';
import { TEMPLATES, templateIds } from '../src/core/templates';
import { TITLES } from './fixtures/titles';
import { fonts, kinsokuViolations } from './helpers';

describe('テンプレート', () => {
  it('7 種が登録されている', () => {
    expect(templateIds()).toEqual(['blog', 'minimal', 'gradient', 'terminal', 'paper', 'event', 'news']);
  });

  it('全テンプレ × 全サイズ × 文言で、タイトルが枠内・禁則違反なし', () => {
    const texts = [TITLES.short, TITLES.next, TITLES.t120, TITLES.t200, TITLES.url];
    for (const t of TEMPLATES) {
      for (const size of Object.keys(SIZES)) {
        for (const title of texts) {
          for (const opt of [{}, { subtitle: TITLES.weather, site: 'kumihan.dev', author: '山田', date: '2026-11-30', tag: 'a,b' }]) {
            const p = parseParams({ template: t.id, size, title, ...opt }, templateIds());
            const { ctx } = layout(p, fonts);
            const boxes = t.layout({ canvas: ctx.canvas, present: ctx.present, r: ctx.r });
            const tt = ctx.title;
            const label = `${t.id}/${size}/${title.slice(0, 8)}`;
            expect(tt.lines.length, label).toBeGreaterThan(0);
            expect(tt.lines.length, label).toBeLessThanOrEqual(boxes.title.maxLines);
            for (const w of tt.widths) expect(w, label).toBeLessThanOrEqual(boxes.title.width);
            expect(tt.lines.length * tt.fontSize * tt.lineHeight, label).toBeLessThanOrEqual(boxes.title.height + 1e-6);
            expect(kinsokuViolations(tt.lines), label).toEqual([]);
            expect(boxes.title.height, label).toBeGreaterThan(0);
          }
        }
      }
    }
  });

  it('任意項目が無いときはタイトル枠が広がる（詰める）', () => {
    for (const t of TEMPLATES) {
      const full = { subtitle: true, site: true, author: true, date: true, tags: true };
      const none = { subtitle: false, site: false, author: false, date: false, tags: false };
      const r = { theme: t.defaults.theme, accent: '#' + t.defaults.accent, font: t.defaults.font, align: t.defaults.align };
      const a = t.layout({ canvas: SIZES.og, present: full, r }).title.height;
      const b = t.layout({ canvas: SIZES.og, present: none, r }).title.height;
      expect(b, t.id).toBeGreaterThan(a);
    }
  });
});
