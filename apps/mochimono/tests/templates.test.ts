import { describe, expect, it } from 'vitest';
import { buildItems, defaultCond } from '../src/core/build.ts';
import { TEMPLATES } from '../src/data/templates.ts';

describe('テンプレートのデータ形式', () => {
  it('id が重ならず、12 種類以上ある', () => {
    expect(TEMPLATES.length).toBeGreaterThanOrEqual(12);
    expect(new Set(TEMPLATES.map((t) => t.id)).size).toBe(TEMPLATES.length);
  });
  for (const t of TEMPLATES) {
    it(`${t.id}: 項目の id が一意で、カテゴリ・オプションが定義済み、数量の単位がある`, () => {
      expect(new Set(t.items.map((i) => i.id)).size).toBe(t.items.length);
      const cats = new Set(t.cats.map((c) => c.id));
      const opts = new Set(t.options.map((o) => o.id));
      for (const i of t.items) {
        expect(cats.has(i.cat), `${i.id} の cat`).toBe(true);
        for (const o of [...(i.if?.opt ?? []), ...(i.if?.notOpt ?? [])]) expect(opts.has(o), `${i.id} の opt ${o}`).toBe(true);
        if (i.qty) expect(i.qty.unit.length).toBeGreaterThan(0);
        if (t.kind === 'todo') expect(typeof i.due, `${i.id} の due`).toBe('number');
        else expect(i.due).toBeUndefined();
        if (i.if?.kids !== undefined || i.qty?.who === 'kids' || i.qty?.who === 'all' || i.qty?.who === 'adults') expect(t.people, `${i.id} は人数の欄が必要`).toBe(true);
        if (i.if?.season) expect(t.season, `${i.id} は季節の欄が必要`).toBe(true);
        if (i.if?.minN !== undefined || i.qty?.by === 'days' || i.qty?.by === 'nights') expect(t.dur || i.qty?.by === undefined, `${i.id} は日数の欄が必要`).toBeTruthy();
        expect(i.name.length).toBeLessThanOrEqual(60);
      }
      if (t.kind === 'todo') expect(t.dateLabel).toBeTruthy();
      // 既定の条件で 10 項目以上、すべてのカテゴリの項目がどこかの条件で出る
      expect(buildItems(t, defaultCond(t, '2026-12-01')).length).toBeGreaterThanOrEqual(10);
      for (const c of t.cats) expect(t.items.some((i) => i.cat === c.id), `${c.id} に項目`).toBe(true);
    });
  }
  it('公的な情報がある分野には出典（https の公的機関）がある', () => {
    for (const id of ['bousai', 'mochidashi', 'hikkoshi', 'shussan', 'kaigai']) {
      const t = TEMPLATES.find((x) => x.id === id)!;
      expect(t.sources?.length, id).toBeGreaterThan(0);
      for (const s of t.sources!) expect(s.url).toMatch(/^https:\/\/www\.[a-z.-]*(go\.jp|japanpost\.jp)\//);
    }
    for (const id of ['shussan', 'hikkoshi', 'nyugaku', 'bousai']) expect(TEMPLATES.find((x) => x.id === id)!.caution).toBeTruthy();
  });
});
