import { describe, expect, it } from 'vitest';
import { act, extractRows, grade, order, startDay, tasksFor, TEIJI } from '../src/sim/engine.ts';
import { doMove, movesOf, newCareer, dayOf, rightSheet, settle, careerLv, type Career } from '../src/sim/career.ts';
import { EVENTS, SCENES, eventById } from '../src/sim/events.ts';
import { PERSON_ORDER, PROJECT_ORDER, PROJECTS, gapOf, PEOPLE } from '../src/sim/people.ts';
import { TASKS, taskById } from '../src/sim/tasks.ts';
import type { Action, Ctx, Day, Grade, Task } from '../src/sim/types.ts';

/** 正しい答えを入れる操作 */
function solve(t: Task, g: Grade): Action[] {
  if (t.type === 'log') return [{ k: 'pick', ...t.evidence[0] }, ...t.questions.slice(0, g).map((q, i): Action => ({ k: 'answer', q: i, a: q.answer }))];
  if (t.type === 'review') return t.issues.slice(0, g).map((x): Action => ({ k: 'note', line: x.lines[0], reason: x.reason }));
  if (t.type === 'test') {
    const extra = t.id === 'bank-test' ? { amount: '0', dest: '同じ銀行' } : { people: '21', day: '平日', student: 'なし' };
    return [...t.cases.flatMap((c, i): Action[] => [{ k: 'run', input: c.input }, { k: 'proof', i }, { k: 'judge', i, v: t.run(c.input) === t.spec(c.input) ? 'ok' : 'ng' }]), ...(g === 3 ? ([{ k: 'run', input: extra }, { k: 'report', run: t.cases.length }] as Action[]) : [])];
  }
  if (t.type === 'extract') return t.conds.flatMap((c, i): Action[] => (c.need ? [{ k: 'check', i }] : []));
  return [...t.items.flatMap((c, i): Action[] => (c.need ? [{ k: 'check', i }] : [])), ...[t.buffer, t.push].slice(0, g - 1).map((q, i): Action => ({ k: 'answer', q: i, a: q.answer }))];
}

type Mode = 'best' | 'worst' | 'idle';
/** 1 日を最後まで遊ぶ。best = いつも適切な行動 / worst = いつもまずい行動 / idle = 仕事をせず待つ */
export function play(d0: Day, mode: Mode): Day {
  let d = d0;
  for (let n = 0; n < 1500 && d.phase !== 'done'; n++) {
    const pickBest = (cs: { mark?: { g: number } }[]) => {
      const v = cs.map((c) => c.mark?.g ?? 1);
      return v.indexOf(mode === 'worst' ? Math.min(...v) : Math.max(...v));
    };
    if (d.scene) {
      const s = SCENES.find((x) => x.id === d.scene)!;
      const c = { grade: d.grade, project: d.project, style: d.style, month: d.month, flags: d.flags, gap: gapOf(d.skills, d.project), t: d.t, company: d.company, tasksDone: 0, tasksLeft: d.tasks.filter((t) => t.status !== 'done' && t.status !== 'hidden').length };
      d = act(d, { k: 'scene', i: pickBest(s.choices(c)) });
      continue;
    }
    if (d.phase === 'close') {
      d = act(d, { k: 'sheet', sheet: { ...rightSheet(d), report: mode === 'worst' ? 1 : 0 } });
      continue;
    }
    const msg = d.msgs.find((m) => m.choices);
    if (msg && mode !== 'idle') {
      d = act(d, { k: 'reply', id: msg.id, i: pickBest(msg.choices!) });
      continue;
    }
    const t = d.tasks.find((x) => x.status === 'todo' || x.status === 'back');
    if (t && mode !== 'idle') {
      d = act(d, { k: 'open', id: t.id });
      if (mode === 'worst') d = act(d, { k: 'ai', mask: false });
      for (const a of mode === 'best' ? solve(taskById(t.id), t.grade) : solve(taskById(t.id), 1).slice(0, 1)) if (d.current === t.id && !d.scene) d = act(d, a);
      if (!d.scene && d.current) d = act(d, { k: 'submit' });
      if (mode === 'worst' && !d.scene && d.phase === 'work') d = act(d, { k: 'wait' });
      continue;
    }
    d = d.t >= TEIJI ? act(d, { k: 'leave' }) : act(d, mode === 'best' && d.hp < 50 ? { k: 'rest' } : { k: 'wait' });
  }
  return d;
}

describe('仕事の中身', () => {
  for (const t of TASKS) {
    it(`${t.id}: 正しい答えは 100 点、答えなしは低い点。どの深さでも成り立つ`, () => {
      for (const g of [1, 2, 3] as Grade[]) {
        let d = startDay({ seed: 1, month: 1, grade: g, project: t.project, company: 'table', skills: PEOPLE.vet.skills });
        d = { ...d, phase: 'work', scene: null, t: 545, tasks: [{ ...d.tasks[0], id: t.id, status: 'todo', results: t.type === 'test' ? t.cases.map(() => ({ judge: '', proof: false })) : [] }], current: t.id, plan: [] };
        expect(grade(t, d.tasks[0]).score).toBeLessThan(50);
        for (const a of solve(t, g)) d = act(d, a);
        expect(grade(t, d.tasks[0]), `${t.id} g${g}`).toEqual({ score: 100, feedback: [] });
      }
      expect(t.hints).toHaveLength(3);
      expect(t.ai.text.length).toBeGreaterThan(20);
    });
  }
  it('行番号は存在する範囲にあり、テスト仕様書の期待値は仕様と一致する', () => {
    for (const t of TASKS) {
      if (t.type === 'log') for (const e of t.evidence) expect(t.files[e.file].lines[e.line]).toBeTruthy();
      if (t.type === 'review') for (const i of t.issues) for (const l of i.lines) expect(t.lines[l]?.length).toBeGreaterThan(0);
      if (t.type === 'test') {
        for (const c of t.cases) expect(t.spec(c.input)).toBe(c.expect);
        expect(t.cases.filter((c) => t.run(c.input) !== t.spec(c.input))).toHaveLength(1);
      }
      if (t.type === 'extract') expect(extractRows(t, [0, 2, 4]).map((r) => r.no)).toEqual([1043, 1046, 1047, 1048, 1049]);
    }
  });
  it('4 種類の仕事が、月ごとに順番に回る', () => {
    for (const p of PROJECT_ORDER) expect(new Set([1, 2, 3, 4].flatMap((m) => tasksFor(p, 2, m))).size).toBe(4);
  });
});

describe('出来事', () => {
  it('選択肢には必ず「適切な行動」が 1 つ以上あり、評価の理由がつく', () => {
    const base: Ctx = { grade: 1, project: 'bank', style: 'office', month: 1, flags: {}, gap: 10, t: 600, company: 'table', tasksDone: 0, tasksLeft: 1 };
    for (const project of PROJECT_ORDER)
      for (const g of [1, 2, 3] as Grade[])
        for (const left of [0, 2]) {
          const c = { ...base, project, grade: g, tasksLeft: left };
          for (const s of SCENES) {
            const cs = s.choices(c);
            expect(cs.length, s.id).toBeGreaterThanOrEqual(2);
            // 「朝の件、見せて」は、ごまかしたあとの場面なので、いちばん良くても「悪くない」
            expect(cs.some((x) => x.mark?.g === (s.id === 'misete' ? 1 : 2)), s.id).toBe(true);
            for (const x of cs) expect(x.next ? SCENES.some((y) => y.id === x.next) : true).toBe(true);
          }
          for (const e of EVENTS.filter((x) => x.kind === 'chat')) {
            expect(e.choices!(c).some((x) => x.mark?.g === 2), e.id).toBe(true);
            expect(e.text!(c).length).toBeGreaterThan(5);
          }
        }
    expect(EVENTS.length).toBeGreaterThanOrEqual(20);
    expect(() => eventById('ev-asakai')).not.toThrow();
  });
});

describe('1 日の進行', () => {
  it('選択肢の並びは日ごとに変わり、いちばん上がいつも同じにならない', () => {
    const tops = Array.from({ length: 300 }, (_, i) => order(i, 'asakai', 3)[0]);
    for (const k of [0, 1, 2]) expect(tops.filter((x) => x === k).length).toBeGreaterThan(60);
    expect(order(5, 'x', 4).sort()).toEqual([0, 1, 2, 3]);
  });
  it('どの人・どの現場でも最後まで進み、適切に動くほうが高い点になる', () => {
    for (const p of PERSON_ORDER)
      for (const j of PROJECT_ORDER)
        for (const seed of [1, 2, 3]) {
          const c = newCareer(p, j);
          const s = (['best', 'worst', 'idle'] as Mode[]).map((m) => {
            const d = play(dayOf(c, seed), m);
            expect(d.phase, `${p} ${j} ${seed} ${m}`).toBe('done');
            for (const v of [d.hp, d.mp, d.client, d.home]) expect(v >= 0 && v <= 100).toBe(true);
            return settle(c, d).result;
          });
          expect(s[0].score, `${p} ${j} ${seed}`).toBeGreaterThanOrEqual(80);
          expect(s[1].score).toBeLessThan(50);
          expect(s[2].score).toBeLessThan(55);
        }
  });
  it('同じ種・同じ操作なら同じ結果になる', () => {
    const c = newCareer('mid', 'maker');
    expect(play(dayOf(c, 42), 'best')).toEqual(play(dayOf(c, 42), 'best'));
  });
  it('出社のみの現場では在宅を選べない。AI 禁止の現場で使うと違反になる', () => {
    let d = dayOf(newCareer('newbie', 'bank'), 5);
    expect(PROJECTS.bank.styles).toEqual(['office']);
    d = { ...d, phase: 'work', scene: null, t: 550, plan: [], tasks: d.tasks.map((t, i) => (i ? t : { ...t, status: 'todo' as const })), current: d.tasks[0].id };
    d = act(d, { k: 'ai', mask: false });
    expect(d.flags.shadow).toBe(true);
    expect(d.marks.at(-1)).toMatchObject({ axis: 'mamoru', g: 0 });
  });
  it('実行していないケースの証跡は残せない', () => {
    let d = dayOf(newCareer('newbie', 'bank'), 5);
    d = { ...d, phase: 'work', scene: null, t: 550, plan: [], tasks: d.tasks.map((t, i) => (i ? t : { ...t, status: 'todo' as const })), current: 'bank-test' };
    d = act(d, { k: 'proof', i: 0 });
    expect(d.tasks[0].results[0].proof).toBe(false);
  });
  it('低い点の提出は 1 回だけ差し戻される', () => {
    let d = dayOf(newCareer('newbie', 'bank'), 5);
    d = { ...d, phase: 'work', scene: null, t: 550, plan: [], tasks: d.tasks.map((t, i) => (i ? t : { ...t, status: 'todo' as const })), current: 'bank-test' };
    for (let i = 0; i < 4; i++) d = act(d, { k: 'judge', i, v: 'ng' });
    d = act(d, { k: 'submit' });
    expect(d.tasks[0].status).toBe('back');
    d = act(d, { k: 'submit' });
    expect(d.tasks[0].status).toBe('done');
  });
});

describe('月をまたぐ成長とお金', () => {
  const run = (c0: Career, months: number, mode: Mode) => {
    let c = c0;
    for (let i = 0; i < months; i++) c = settle(c, play(dayOf(c, i + 1), mode)).career;
    return c;
  };
  it('新人は数か月で一人前（Lv.10）になり、仕事の深さが変わる', () => {
    const c = run(newCareer('newbie', 'bank'), 6, 'best');
    expect(careerLv(c)).toBeGreaterThanOrEqual(10);
    expect(careerLv(run(newCareer('newbie', 'bank'), 3, 'best'))).toBeLessThan(10);
    expect(dayOf(c, 1).tasks).toHaveLength(3);
  });
  it('単価が上がっても、等級の会社では給与が少ししか上がらない', () => {
    const c0 = newCareer('mid', 'maker');
    const c = run(c0, 6, 'best');
    expect(c.tanka - c0.tanka).toBeGreaterThanOrEqual(60000);
    expect(c.salary - c0.salary).toBeLessThan((c.tanka - c0.tanka) / 5);
  });
  it('単価を聞く・昇給の相談・転職ができる。条件に合わないものは選べない', () => {
    const c = run(newCareer('mid', 'maker'), 3, 'best');
    expect(movesOf(c).find((m) => m.id === 'company:free')!.disabled).toBeTruthy();
    const k = c.knowsTanka ? c : doMove(c, 'tanka').career;
    expect(k.knowsTanka).toBe(true);
    const r = doMove(k, 'raise').career;
    expect(r.salary).toBeGreaterThan(k.salary);
    expect(movesOf(r).find((m) => m.id === 'raise')!.disabled).toBeTruthy();
    const t = doMove(c, 'company:kangen').career;
    expect(t.company).toBe('kangen');
    expect(doMove(newCareer('newbie', 'bank'), 'company:free').career.company).toBe('table');
  });
});
