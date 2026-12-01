import { describe, expect, it } from 'vitest';
import { BUILTIN_RECIPES } from '../src/data/recipes.ts';
import { checkWeek, generateWeek, mainPool, normalizeOpts, rerollDay, dishesForShopping, addDays, dayLabel } from '../src/core/menu.ts';
import type { GenOpts, Recipe } from '../src/core/types.ts';

const R = BUILTIN_RECIPES;
const SEEDS = Array.from({ length: 300 }, (_, i) => i * 7919 + 1);

describe('最初から使えるレシピ', () => {
  it('60 品以上・id が重ならない・主菜/副菜/汁物がそろう', () => {
    expect(R.length).toBeGreaterThanOrEqual(60);
    expect(new Set(R.map((r) => r.id)).size).toBe(R.length);
    expect(R.filter((r) => r.cat === 'main').length).toBeGreaterThanOrEqual(25);
    expect(R.filter((r) => r.cat === 'side').length).toBeGreaterThanOrEqual(15);
    expect(R.filter((r) => r.cat === 'soup').length).toBeGreaterThanOrEqual(10);
  });
  it('材料と手順があり、作り置きのタグと保存日数が対応している', () => {
    for (const r of R) {
      expect(r.ings.length, r.id).toBeGreaterThanOrEqual(2);
      expect(r.steps.length, r.id).toBeGreaterThanOrEqual(2);
      for (const [n] of r.ings) expect(n.trim(), r.id).not.toBe('');
      expect(r.tags.includes('作り置き'), r.id).toBe(!!r.keep);
    }
  });
});

const VARIANTS: Partial<GenOpts>[] = [
  {},
  { maxTime: 15 },
  { maxTime: 20 },
  { tsukurioki: true },
  { genres: ['wa'] },
  { genres: ['yo', 'chu'] },
  { avoid: ['fish', 'seafood'] },
  { soup: false, days: 5 },
  { days: 14 },
  { balance: false },
];

describe('献立の自動提案（多数のシードで条件を守る）', () => {
  for (const v of VARIANTS) {
    it(`条件 ${JSON.stringify(v)}`, () => {
      const o = normalizeOpts(v);
      for (const seed of SEEDS) {
        const { week, relaxed, empty } = generateWeek(R, v, seed, '2026-12-07');
        expect(empty).toBe(false);
        expect(week.days.length).toBe(o.days);
        const errs = checkWeek(R, week);
        expect(errs, `seed ${seed}`).toEqual([]);
        expect(relaxed, `seed ${seed}`).toBe(false);
        for (const d of week.days) {
          expect(d.side).not.toBe('');
          if (o.soup) expect(d.soup).not.toBeNull();
          else expect(d.soup).toBeNull();
        }
      }
    });
  }

  it('主材料が前の日と続かない（全シード）', () => {
    const byId = new Map(R.map((r) => [r.id, r]));
    for (const seed of SEEDS) {
      const { week } = generateWeek(R, {}, seed, '2026-12-07');
      const mains = week.days.map((d) => byId.get(d.main)!.main);
      for (let i = 1; i < mains.length; i++) expect(mains[i]).not.toBe(mains[i - 1]);
    }
  });

  it('同じシード・同じ条件なら同じ献立（再現性）、シードが違えば変わる', () => {
    const a = generateWeek(R, { maxTime: 30 }, 12345, '2026-12-07').week;
    const b = generateWeek(R, { maxTime: 30 }, 12345, '2026-12-07').week;
    expect(a).toEqual(b);
    const diff = SEEDS.slice(0, 20).map((s) => JSON.stringify(generateWeek(R, {}, s, '2026-12-07').week.days));
    expect(new Set(diff).size).toBeGreaterThan(15);
  });

  it('作り置き: 副菜が何日か続き、保存の目安の日数を超えない', () => {
    const byId = new Map(R.map((r) => [r.id, r]));
    for (const seed of SEEDS) {
      const { week } = generateWeek(R, { tsukurioki: true }, seed, '2026-12-07');
      let run = 1;
      for (let i = 1; i <= week.days.length; i++) {
        if (i < week.days.length && week.days[i].side === week.days[i - 1].side) run++;
        else {
          const s = byId.get(week.days[i - 1].side)!;
          expect(run).toBeLessThanOrEqual(Math.min(3, s.keep!));
          run = 1;
        }
      }
      expect(new Set(week.days.map((d) => d.side)).size).toBeLessThan(week.days.length);
    }
  });

  it('候補がない条件では空を返す', () => {
    const r = generateWeek(R, { maxTime: 1 }, 1, '2026-12-07');
    expect(r.empty).toBe(true);
  });

  it('自分のレシピも候補に入る', () => {
    const mine: Recipe = { id: 'u1', title: '自作の主菜', cat: 'main', genre: 'wa', main: 'other', time: 10, tags: [], serves: 2, ings: [['玉ねぎ', '1個']], steps: ['作る', '食べる'], user: true };
    expect(mainPool([...R, mine], normalizeOpts({ maxTime: 10 })).some((r) => r.id === 'u1')).toBe(true);
  });
});

describe('気に入らない日だけ入れ替え', () => {
  it('入れ替えた日以外は変わらず、条件を守る（多数のシード・全部の日）', () => {
    for (const seed of SEEDS.slice(0, 80)) {
      for (const v of [{}, { maxTime: 20 }, { tsukurioki: true }]) {
        let week = generateWeek(R, v, seed, '2026-12-07').week;
        for (let i = 0; i < week.days.length; i++) {
          const before = week;
          const next = rerollDay(R, week, i, 'all');
          expect(next, `seed ${seed} day ${i}`).not.toBeNull();
          week = next!;
          expect(week.days[i].main).not.toBe(before.days[i].main);
          for (let k = 0; k < week.days.length; k++) {
            if (k === i) continue;
            expect(week.days[k].main).toBe(before.days[k].main);
            if (!before.opts.tsukurioki) expect(week.days[k].side).toBe(before.days[k].side);
            expect(week.days[k].soup).toBe(before.days[k].soup);
          }
          expect(checkWeek(R, week), `seed ${seed} day ${i}`).toEqual([]);
        }
      }
    }
  });

  it('副菜だけ・汁物だけの入れ替え', () => {
    const w = generateWeek(R, {}, 42, '2026-12-07').week;
    const s = rerollDay(R, w, 3, 'side')!;
    expect(s.days[3].side).not.toBe(w.days[3].side);
    expect(s.days[3].main).toBe(w.days[3].main);
    const p = rerollDay(R, w, 3, 'soup')!;
    expect(p.days[3].soup).not.toBe(w.days[3].soup);
    expect(p.days[3].side).toBe(w.days[3].side);
  });

  it('入れ替えも再現できる（同じ週・同じ日・同じ回数なら同じ結果）', () => {
    const w = generateWeek(R, {}, 777, '2026-12-07').week;
    expect(rerollDay(R, w, 2)).toEqual(rerollDay(R, w, 2));
  });
});

describe('日付・買い物用の料理', () => {
  it('日付', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(dayLabel('2026-12-07')).toBe('12/7（月）');
  });
  it('作り置きで続く副菜は 1 回だけ数える', () => {
    const w = generateWeek(R, { tsukurioki: true }, 5, '2026-12-07').week;
    const dishes = dishesForShopping(R, w);
    const sides = dishes.filter((d) => d.cat === 'side');
    expect(sides.length).toBe(new Set(w.days.map((d, i) => (i > 0 && w.days[i - 1].side === d.side ? null : i)).filter((x) => x !== null)).size);
  });
});
