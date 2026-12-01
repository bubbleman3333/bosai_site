import { describe, expect, it } from 'vitest';
import { mulberry32 } from '../src/lib/rng.ts';
import { createSheet, newMember, normalizeSheet } from '../src/lib/sheet.ts';
import { solve } from '../src/lib/solver.ts';
import type { Sheet } from '../src/lib/types.ts';
import { validate } from '../src/lib/validate.ts';

const HARD = ['short', 'wishOff', 'consecutive', 'ngPair', 'nightRest', 'notAllowed', 'maxDays', 'maxHours'];

/**
 * 条件をランダムに付けたシフト表。テンプレートのメンバーに 4 人足し、
 * 希望休は 1 人 3 日・1 日 2 人までにする（必ず解ける範囲で、条件を守れるかを確かめる）
 */
function scenario(template: string, seed: number, ng = true): Sheet {
  const base = createSheet({ year: 2027, month: 1, template, id: 'test' });
  base.members.push(newMember('応援A', 'x1'), newMember('応援B', 'x2'), newMember('応援C', 'x3'), newMember('応援D', 'x4'));
  const s = normalizeSheet(base);
  const rnd = mulberry32(seed);
  const n = 31;
  const perDay = new Array(n).fill(0);
  for (const m of s.members) {
    const row = new Array<string>(n).fill('');
    let k = 0;
    while (k < 3) {
      const d = Math.floor(rnd() * n);
      if (row[d] || perDay[d] >= 2) continue;
      row[d] = 'off';
      perDay[d]++;
      k++;
    }
    s.wishes[m.id] = row;
  }
  if (ng) s.rules.ngPairs = [[s.members[0].id, s.members[1].id], [s.members[2].id, s.members[3].id]];
  s.rules.maxConsecutive = 5;
  return s;
}

const hardOf = (s: Sheet, cells: Sheet['cells']) => validate(s, cells).filter((v) => HARD.includes(v.type));

describe('自動作成: 必要人数・希望休・連勤上限・相性を守る', () => {
  for (const template of ['simple', 'kaigo', 'inshoku']) {
    it(`${template}: 30 通りのシードで、守るべき条件の違反が 0 件`, () => {
      for (let seed = 1; seed <= 30; seed++) {
        const s = scenario(template, seed);
        const r = solve(s, { seed, tries: 2, iterations: 800 });
        const bad = hardOf(s, r.cells);
        expect(bad, `template=${template} seed=${seed}`).toEqual([]);
        // 希望休の日は勤務になっていない
        for (const m of s.members) {
          s.wishes[m.id].forEach((w, i) => {
            if (w === 'off') expect(['off', 'yukyu', '']).toContain(r.cells[m.id][i]);
          });
        }
      }
    });
  }

  it('夜勤の翌日は「明け」になる（介護）', () => {
    const s = scenario('kaigo', 7);
    const r = solve(s, { seed: 7 });
    for (const m of s.members) {
      r.cells[m.id].forEach((v, i) => {
        if (v === 'night' && i + 1 < 31) expect(r.cells[m.id][i + 1]).toBe('ake');
      });
    }
  });

  it('勤務日数の上限・下限と、入れる勤務パターンの指定を守る', () => {
    const s = scenario('simple', 3);
    s.members[2].maxDays = 10;
    s.members[3].minDays = 20;
    s.members[4].allowed = ['early'];
    const r = solve(s, { seed: 3 });
    const vs = validate(s, r.cells);
    expect(vs.filter((v) => ['maxDays', 'notAllowed', 'minDays', 'short'].includes(v.type))).toEqual([]);
    expect(r.cells[s.members[2].id].filter((v) => v === 'early' || v === 'late').length).toBeLessThanOrEqual(10);
    expect(r.cells[s.members[4].id].every((v) => v !== 'late')).toBe(true);
  });

  it('勤務日数が公平（全員が条件なしなら、差は 3 日以内）', () => {
    const s = scenario('simple', 11, false);
    const r = solve(s, { seed: 11 });
    const days = s.members.map((m) => r.cells[m.id].filter((v) => v === 'early' || v === 'late').length);
    expect(Math.max(...days) - Math.min(...days)).toBeLessThanOrEqual(3);
  });

  it('人が足りないときは、不足を違反として返す（無理に詰め込まない）', () => {
    const s = createSheet({ year: 2027, month: 2, template: 'simple', id: 't' });
    s.members = s.members.slice(0, 2);
    const r = solve({ ...s, cells: {}, locks: {}, wishes: { m1: new Array(28).fill(''), m2: new Array(28).fill('') } }, { seed: 1, tries: 1, iterations: 200 });
    expect(r.violations.some((v) => v.type === 'short')).toBe(true);
    expect(r.violations.some((v) => v.type === 'consecutive')).toBe(false);
  });
});

describe('シードの再現性と固定セル', () => {
  it('同じ条件・同じシードなら同じ結果、シードを変えると変わる', () => {
    const s = scenario('kaigo', 5);
    const a = solve(s, { seed: 42 });
    const b = solve(s, { seed: 42 });
    const c = solve(s, { seed: 43 });
    expect(a.cells).toEqual(b.cells);
    expect(a.cells).not.toEqual(c.cells);
  });

  it('固定したセルは変わらない（多数のシード）', () => {
    for (let seed = 1; seed <= 15; seed++) {
      const s = scenario('simple', seed);
      const rnd = mulberry32(seed * 31);
      const fixed: [string, number, string][] = [];
      for (let k = 0; k < 12; k++) {
        const m = s.members[Math.floor(rnd() * s.members.length)];
        const d = Math.floor(rnd() * 31);
        const v = ['early', 'late', 'off'][Math.floor(rnd() * 3)];
        s.cells[m.id][d] = v;
        s.locks[m.id][d] = true;
        fixed.push([m.id, d, v]);
      }
      const r = solve(s, { seed, tries: 2, iterations: 600 });
      for (const [mid, d, v] of fixed) expect(r.cells[mid][d]).toBe(s.cells[mid][d] === v ? v : s.cells[mid][d]);
    }
  });

  it('固定していない手入力は作り直される', () => {
    const s = scenario('simple', 2);
    s.cells.m1 = new Array(31).fill('late');
    const r = solve(s, { seed: 2 });
    expect(r.cells.m1.filter((v) => v === 'late').length).toBeLessThan(31);
  });
});
