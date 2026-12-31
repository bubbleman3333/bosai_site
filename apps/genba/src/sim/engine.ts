/** 1 日の進行。act(状態, 操作) → 新しい状態。乱数は seed だけから作るので、同じ操作なら同じ結果になる */
import { EVENTS, POOL_COUNT, eventById, sceneById } from './events.ts';
import { PROJECTS, gapOf } from './people.ts';
import { TASKS, taskById } from './tasks.ts';
import type { Action, Choice, CompanyId, Ctx, Day, Effect, ExtractTask, Grade, Msg, ProjectId, SkillId, Skills, Task, TaskState, Who } from './types.ts';

export const HARD_END = 21 * 60;
export const TEIJI = 18 * 60;
export const clock = (t: number) => `${Math.floor(t / 60)}:${String(Math.floor(t % 60)).padStart(2, '0')}`;
const clamp = (x: number, a = 0, b = 100) => Math.max(a, Math.min(b, x));

export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** 選択肢を見せる順番。適切なものがいつも同じ場所に来ないように、日と場面ごとに変える（中身は元の番号） */
export function order(seed: number, key: string, n: number): number[] {
  let h = seed >>> 0;
  for (const ch of key) h = Math.imul(h ^ ch.charCodeAt(0), 16777619) >>> 0;
  const r = rng(h);
  const a = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(r() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

export function ctxOf(d: Day): Ctx {
  const shown = d.tasks.filter((t) => t.status !== 'hidden');
  return { grade: d.grade, project: d.project, style: d.style, month: d.month, flags: d.flags, gap: gapOf(d.skills, d.project), t: d.t, company: d.company, tasksDone: shown.filter((t) => t.status === 'done').length, tasksLeft: shown.filter((t) => t.status !== 'done').length };
}

/** その日の仕事。月ごとに順ぐりに出すので、4 種類がひととおり回る */
export function tasksFor(project: ProjectId, grade: Grade, month: number): string[] {
  const list = TASKS.filter((t) => t.project === project);
  const count = grade === 1 ? 2 : 3;
  const from = ((month - 1) * count) % list.length;
  return Array.from({ length: count }, (_, i) => list[(from + i) % list.length].id);
}

function newTask(id: string, grade: Grade, at: number, due: number): TaskState {
  const t = taskById(id);
  return {
    id, grade, at, due, status: 'hidden', spent: 0, opened: false, hints: 0, clarified: false, ai: 'none', aiAt: 0, score: 0, tries: 0, pick: null, answers: [], notes: [], checks: [],
    runs: [], results: t.type === 'test' ? t.cases.map(() => ({ judge: '' as const, proof: false })) : [], report: -1, feedback: [], seen: [{ file: 0 }],
  };
}

export type StartOptions = { seed: number; month: number; grade: Grade; project: ProjectId; company: CompanyId; skills: Skills; client?: number; home?: number; knowsRule?: boolean };

export function startDay(o: StartOptions): Day {
  const ids = tasksFor(o.project, o.grade, o.month);
  const slots = o.grade === 1 ? [[545, 720], [785, 1050]] : [[545, 700], [660, 960], [800, 1070]];
  return {
    v: 1, seed: o.seed >>> 0, month: o.month, grade: o.grade, project: o.project, company: o.company, skills: { ...o.skills }, style: PROJECTS[o.project].styles[0], phase: 'morning', t: 400,
    hp: 82, mp: 80, client: o.client ?? 55, home: o.home ?? 55, clockIn: 540, clockOut: 0, scene: 'wake', queue: [], plan: [], later: [], msgs: [], nextId: 1,
    tasks: ids.map((id, i) => newTask(id, o.grade, slots[i][0], slots[i][1])), current: null, flags: o.knowsRule ? { knowsRule: true } : {}, marks: [], gain: {}, rests: 0, down: false, sheet: null,
  };
}

/** 候補の割り込みを、時間が偏らないように選ぶ */
function makePlan(d: Day): void {
  const r = rng(d.seed ^ 0x51f3);
  const c = ctxOf(d);
  const at = (e: { at: [number, number] }) => {
    const t = Math.round(e.at[0] + (e.at[1] - e.at[0]) * r());
    // 昼休みの前後には割り込みを置かない
    return t > 712 && t < 785 && e.at[0] !== e.at[1] ? 785 + (t - 712) / 8 : t;
  };
  // 途中で決まる条件（ごまかし など）があるので、必ず起きるものは起きるときに条件を見る
  const always = EVENTS.filter((e) => e.always);
  const pool = EVENTS.filter((e) => !e.always && (!e.when || e.when(c))).map((e) => ({ e, k: r() })).sort((a, b) => a.k - b.k);
  // 経歴書の話は、背伸びした現場では必ず聞かれる
  const forced = pool.filter((x) => x.e.id === 'mori-bare');
  const picked = [...forced, ...pool.filter((x) => x.e.id !== 'mori-bare')].slice(0, POOL_COUNT).map((x) => x.e);
  d.plan = [...always, ...picked].map((e) => ({ at: at(e), ev: e.id })).sort((a, b) => a.at - b.at);
}

function apply(d: Day, e: Effect): void {
  if (e.hp) d.hp = clamp(d.hp + e.hp);
  if (e.mp) d.mp = clamp(d.mp + e.mp);
  if (e.client) d.client = clamp(d.client + e.client);
  if (e.home) d.home = clamp(d.home + e.home);
  if (e.flag) d.flags[e.flag] = true;
  if (e.skill) for (const [k, v] of Object.entries(e.skill)) addSkill(d, k as SkillId, v);
}
const addSkill = (d: Day, k: SkillId, v: number) => {
  d.gain[k] = (d.gain[k] ?? 0) + v;
};
function say(d: Day, who: Who | 'me', text: string, more: Partial<Msg> = {}): void {
  d.msgs.push({ id: d.nextId++, who, t: d.t, text, ...more });
}
function openScene(d: Day, id: string): void {
  if (d.scene) d.queue.push(id);
  else d.scene = id;
}

/** 返事の期限。昼休みの 1 時間は数えない */
const due = (t: number, n: number) => (t < 720 && t + n > 720 ? t + n + 60 : t + n);

function fire(d: Day, ev: string): void {
  const e = eventById(ev);
  const c = ctxOf(d);
  if (e.when && !e.when(c)) return;
  if (e.kind === 'scene') return openScene(d, e.scene!);
  say(d, e.from!, e.text!(c), { ev, dueAt: e.due ? due(d.t, e.due) : undefined, choices: e.choices!(c) });
}

/** 時間を進める。途中で場面が開いたら、そこで止まる（残りの時間は捨てずに進めてから開く） */
function pass(d: Day, minutes: number, resting = false): void {
  let left = Math.max(0, minutes);
  const cur = d.current ? d.tasks.find((x) => x.id === d.current) : null;
  while (left > 0 && d.phase === 'work') {
    const step = Math.min(1, left);
    left -= step;
    d.t += step;
    if (cur && cur.status !== 'done') cur.spent += step;
    const late = d.t > TEIJI ? 2 : 1;
    if (!resting) d.hp = clamp(d.hp - (step * late * (d.style === 'office' ? 5.2 : 4.2)) / 60);
    if (!resting) d.mp = clamp(d.mp - (step * late * 2.6) / 60);
    while (d.plan.length && d.plan[0].at <= d.t) fire(d, d.plan.shift()!.ev);
    for (const x of d.later.filter((q) => q.at <= d.t)) {
      say(d, x.who, x.text);
      if (x.eff) apply(d, x.eff);
    }
    d.later = d.later.filter((q) => q.at > d.t);
    for (const x of d.tasks) {
      if (x.status === 'hidden' && x.at <= d.t) {
        x.status = 'todo';
        const t = taskById(x.id);
        say(d, t.from, `チケット ${t.ticket}「${t.title}」をお願いします。${clock(x.due)} までだと助かります。`);
      }
      if (x.ai === 'wait' && x.aiAt <= d.t) {
        x.ai = 'ready';
        say(d, 'bot', `AI の答えが返ってきました（${taskById(x.id).ticket}）。`);
      }
    }
    for (const g of d.msgs) {
      if (g.choices && !g.late && g.dueAt && g.dueAt < d.t) {
        g.late = true;
        const l = eventById(g.ev!).late;
        if (l) {
          apply(d, l);
          say(d, g.who, l.text);
        }
      }
    }
    if ((d.hp <= 0 || d.mp <= 0) && !d.scene && !d.queue.includes('down')) {
      openScene(d, 'down');
    }
    if (d.t >= HARD_END) leave(d);
  }
}

function leave(d: Day): void {
  d.clockOut = Math.floor(d.t);
  d.phase = 'close';
  d.scene = null;
  d.queue = [];
  d.current = null;
}

/** 力の差・体調で、かかる時間が変わる */
export function costOf(d: Day, task: Task, base: number): number {
  const need = PROJECTS[d.project].need[task.skill];
  const mult = Math.max(0.7, Math.min(1.7, 1 + (need - d.skills[task.skill]) / 60)) * (d.hp < 25 || d.mp < 20 ? 1.25 : 1);
  return Math.max(1, Math.round(base * mult));
}

function choose(d: Day, c: Choice): void {
  apply(d, c);
  if (c.mark) d.marks.push({ ...c.mark, label: c.label });
}

export const extractRows = (t: ExtractTask, checks: number[]) => t.rows.filter((r) => checks.every((i) => t.conds[i].pass(r)));
const aiAllowed = (d: Day) => PROJECTS[d.project].ai !== 'ban';

/** 採点。0〜100 と、直すべき点 */
export function grade(t: Task, s: TaskState): { score: number; feedback: string[] } {
  const fb: string[] = [];
  let score = 0;
  if (t.type === 'log') {
    const qs = t.questions.slice(0, s.grade);
    const hit = !!s.pick && t.evidence.some((e) => e.file === s.pick!.file && e.line === s.pick!.line);
    if (!hit) fb.push('選んだ行は、原因そのものではないようです。最初におかしくなった行を探してみてください。');
    const ok = qs.filter((q, i) => s.answers[i] === q.answer).length;
    qs.forEach((q, i) => {
      if (s.answers[i] !== q.answer) fb.push(`「${q.q}」: ${q.why}`);
    });
    score = (hit ? 40 : 0) + (60 * ok) / qs.length;
  } else if (t.type === 'review') {
    const found = t.issues.filter((x) => s.notes.some((k) => x.lines.includes(k.line) && k.reason === x.reason));
    const wrong = s.notes.filter((k) => !t.issues.some((x) => x.lines.includes(k.line))).length;
    score = Math.min(1, found.length / s.grade) * 100 - wrong * 15;
    if (found.length < s.grade) fb.push(`見つかった問題は ${found.length} 件。まだ見落としがあります。`);
    if (wrong) fb.push(`問題のない行への指摘が ${wrong} 件ありました。`);
    if (s.notes.some((k) => t.issues.some((x) => x.lines.includes(k.line) && x.reason !== k.reason))) fb.push('行は合っていますが、理由が違う指摘があります。');
  } else if (t.type === 'test') {
    const per = 100 / t.cases.length;
    let proof = 0;
    t.cases.forEach((c, i) => {
      const truth = t.run(c.input) === t.spec(c.input) ? 'ok' : 'ng';
      const r = s.results[i];
      if (r.judge === truth) score += per;
      else fb.push(`ケース ${i + 1}「${c.desc}」の判定を見直してください。`);
      if (!r.proof) proof++;
    });
    if (proof) {
      score -= proof * 6;
      fb.push(`証跡が ${proof} 件ありません。`);
    }
    if (s.grade === 3) {
      const r = s.runs[s.report];
      const good = !!r && t.run(r.input) !== t.spec(r.input) && !t.cases.some((c) => JSON.stringify(c.input) === JSON.stringify(r.input));
      score = score * 0.7 + (good ? 30 : 0);
      if (!good) fb.push('仕様書のケース以外で見つけた不具合が、報告されていません。');
    }
  } else if (t.type === 'extract') {
    const got = extractRows(t, s.checks);
    const want = t.rows.filter((r) => t.conds.every((c) => !c.need || c.pass(r)));
    const same = got.filter((r) => want.includes(r)).length;
    score = got.length === want.length && same === want.length ? 100 : Math.max(0, (same / Math.max(got.length, want.length)) * 100 - 35);
    if (score < 100) fb.push('営業部の数字と件数が合いません。「有効な」「先月の」の意味を確かめてください。');
  } else {
    const need = t.items.filter((x) => x.need).length;
    const ok = s.checks.filter((i) => t.items[i].need).length;
    const extra = s.checks.length - ok;
    let base = Math.max(0, (ok / need) * 100 - extra * 20);
    if (ok < need) fb.push(`必要な作業が ${need - ok} 件抜けています。`);
    if (extra) fb.push(`今回は要らない作業が ${extra} 件入っています。`);
    const qs = [t.buffer, t.push].slice(0, s.grade - 1);
    if (qs.length) {
      const q = qs.filter((x, i) => s.answers[i] === x.answer).length;
      base = base * 0.6 + (q / qs.length) * 40;
      qs.forEach((x, i) => {
        if (s.answers[i] !== x.answer) fb.push(`「${x.q}」: ${x.why}`);
      });
    }
    score = base;
  }
  return { score: Math.round(clamp(score)), feedback: fb };
}

/** 提出に足りないもの（なければ空） */
export function missing(t: Task, s: TaskState): string {
  if (t.type === 'log') return !s.pick ? '原因の行を選んでください' : t.questions.slice(0, s.grade).some((_, i) => s.answers[i] === undefined || s.answers[i] === null) ? '質問に答えてください' : '';
  if (t.type === 'review') return s.notes.length ? '' : '問題のある行を 1 つ以上選んでください';
  if (t.type === 'test') return s.results.some((r) => !r.judge) ? 'すべてのケースに OK / NG をつけてください' : '';
  if (!s.checks.length) return '項目を 1 つ以上選んでください';
  if (t.type === 'estimate' && [t.buffer, t.push].slice(0, s.grade - 1).some((_, i) => s.answers[i] === undefined || s.answers[i] === null)) return '質問に答えてください';
  return '';
}

function submit(d: Day, t: Task, s: TaskState): void {
  if (missing(t, s)) return;
  pass(d, costOf(d, t, 5));
  if (d.phase !== 'work') return;
  const g = grade(t, s);
  s.tries++;
  const late = d.t > s.due;
  s.feedback = g.feedback;
  if (g.score < 70 && s.tries === 1) {
    s.status = 'back';
    s.score = g.score;
    d.client = clamp(d.client - 3);
    say(d, t.from === 'bot' ? 'leader' : t.from, `${t.ticket} 見ました。差し戻します。\n${g.feedback.join('\n')}`);
    return;
  }
  // 1 回差し戻されたぶんと、おくれたぶんを引く
  s.score = clamp(g.score - (s.tries > 1 ? 12 : 0) - (late ? 10 : 0));
  s.status = 'done';
  d.current = null;
  d.client = clamp(d.client + (s.score >= 85 ? 8 : s.score >= 65 ? 4 : -6));
  d.mp = clamp(d.mp + (s.score >= 65 ? 5 : -5));
  addSkill(d, t.skill, s.score >= 85 ? 4 : s.score >= 50 ? 3 : 2);
  const reply = s.score >= 85 ? '完璧です。このまま進めます。ありがとう！' : s.score >= 65 ? '確認しました。だいたい大丈夫です。細かいところは、こちらで直しておきますね。' : 'ありがとうございます。……うーん、残りはこちらで引き取ります。';
  d.later.push({ at: d.t + 9, who: t.from === 'bot' ? 'leader' : t.from, text: `${t.ticket} ${reply}${late ? '（期限を少し過ぎていました。遅れそうなときは先に教えてください）' : ''}` });
}

function onTask(d: Day, a: Action): void {
  const s = d.tasks.find((x) => x.id === d.current);
  if (!s || s.status === 'done') return;
  const t = taskById(s.id);
  const cost = (n: number) => pass(d, costOf(d, t, n));
  switch (a.k) {
    case 'hint':
      if (s.hints >= t.hints.length) return;
      s.hints++;
      if (s.hints === 1 && s.spent < 60) d.marks.push({ axis: 'hou', g: 2, why: '長く悩む前に相談できました。', label: `${t.ticket} の相談` });
      if (s.hints === 3 && d.grade > 1) d.client = clamp(d.client - 1);
      return pass(d, d.grade === 1 ? 5 : 8);
    case 'clarify':
      if ((t.type !== 'extract' && t.type !== 'estimate') || s.clarified) return;
      s.clarified = true;
      d.marks.push({ axis: 'hou', g: 2, why: 'あいまいな言葉を、作る前に確かめました。', label: `${t.ticket} の確認` });
      addSkill(d, 'kaiwa', 1);
      return pass(d, 8);
    case 'ai': {
      if (s.ai !== 'none') return;
      const mode = PROJECTS[d.project].ai;
      if (mode === 'ban') {
        // 私物の端末で AI に聞く（ルール違反）
        s.ai = 'ready';
        d.flags.shadow = true;
        d.marks.push({ axis: 'mamoru', g: 0, why: '禁止された現場で、私物の端末から業務の内容を AI に入力しました。見つからなくても、情報は外に出ています。', label: '私物のスマホで AI に聞く' });
        const found = rng(d.seed ^ (s.id.length * 7919 + d.tasks.indexOf(s) * 31))() < 0.6;
        if (found) d.later.push({ at: d.t + 50, who: 'jousys', text: '執務室での私物端末の利用について確認したいことがあります。至急ご連絡ください。自社の責任者の方にもお伝えしています。', eff: { client: -25, home: -20, mp: -15, flag: 'incident' } });
        return pass(d, 5);
      }
      s.ai = 'wait';
      s.aiAt = d.t + (mode === 'agent' ? 14 : 6);
      addSkill(d, 'ai', 1);
      if (t.ai.secret && !a.mask) {
        d.flags.leak = true;
        d.marks.push({ axis: 'mamoru', g: 0, why: `「${t.ai.secret}」を伏せずに AI に入力しました。使ってよい AI でも、入れてよい情報は決まっています。`, label: 'そのまま AI に貼る' });
        d.later.push({ at: d.t + 60, who: 'jousys', text: `社内 AI の利用記録で、${t.ai.secret}の入力が見つかりました。経緯を報告してください。`, eff: { client: -12, home: -8, mp: -8, flag: 'incident' } });
      } else if (t.ai.secret) d.marks.push({ axis: 'mamoru', g: 2, why: '伏せるべき情報を置きかえてから、AI に聞きました。', label: '情報を伏せて AI に聞く' });
      return pass(d, a.mask ? 6 : 2);
    }
    case 'file':
      if (t.type !== 'log') return;
      if (!s.seen.some((x) => x.file === a.file)) {
        s.seen.push({ file: a.file });
        cost(3);
      }
      return;
    case 'grep':
      return cost(1);
    case 'pick':
      if (t.type === 'log') s.pick = { file: a.file, line: a.line };
      return;
    case 'answer':
      s.answers[a.q] = a.a;
      return;
    case 'note':
      if (t.type !== 'review') return;
      s.notes = [...s.notes.filter((x) => x.line !== a.line), { line: a.line, reason: a.reason }].sort((x, y) => x.line - y.line);
      return cost(3);
    case 'unnote':
      s.notes = s.notes.filter((x) => x.line !== a.line);
      return;
    case 'check':
      s.checks = s.checks.includes(a.i) ? s.checks.filter((x) => x !== a.i) : [...s.checks, a.i].sort((x, y) => x - y);
      return t.type === 'extract' ? cost(2) : undefined;
    case 'run':
      if (t.type !== 'test') return;
      s.runs.push({ input: { ...a.input }, out: t.run(a.input), at: Math.floor(d.t) });
      return cost(3);
    case 'judge':
      if (s.results[a.i]) s.results[a.i].judge = a.v;
      return;
    case 'proof':
      if (!s.results[a.i] || t.type !== 'test') return;
      // 実行していないケースの証跡は残せない
      if (!s.results[a.i].proof && !s.runs.some((r) => JSON.stringify(r.input) === JSON.stringify(t.cases[a.i].input))) return;
      s.results[a.i].proof = !s.results[a.i].proof;
      return s.results[a.i].proof ? cost(1) : undefined;
    case 'report':
      s.report = s.report === a.run ? -1 : a.run;
      return;
    case 'submit':
      return submit(d, t, s);
    default:
  }
}

export function act(prev: Day, a: Action): Day {
  const d = structuredClone(prev);
  if (a.k === 'read') {
    for (const g of d.msgs) g.read = true;
    return d;
  }
  if (d.scene) {
    const def = sceneById(d.scene);
    if (a.k === 'scene') {
      const c = def.choices(ctxOf(d))[a.i];
      if (!c) return prev;
      const id = d.scene;
      choose(d, c);
      if (c.do === 'office' || c.do === 'remote') d.style = c.do;
      d.scene = null;
      if (d.phase === 'morning') {
        if (c.next) d.scene = c.next;
        else beginWork(d, c.min ?? 0);
        return d;
      }
      if (id === 'lunch') {
        // 昼休みは 13:00 まで
        const skip = Math.max(0, 780 - d.t);
        pass(d, skip, true);
      } else if (c.min) pass(d, c.min);
      if (d.phase !== 'work') return d;
      if (c.do === 'leave') {
        d.down = id === 'down';
        leave(d);
        return d;
      }
      if (!d.scene && d.queue.length) d.scene = d.queue.shift()!;
      return d;
    }
    return prev;
  }
  if (d.phase === 'close') {
    if (a.k === 'sheet') {
      d.sheet = a.sheet;
      d.phase = 'done';
      return d;
    }
    return prev;
  }
  if (d.phase !== 'work') return prev;
  switch (a.k) {
    case 'tick':
      pass(d, a.m);
      return d;
    case 'reply': {
      const g = d.msgs.find((x) => x.id === a.id);
      const c = g?.choices?.[a.i];
      if (!g || !c) return prev;
      const late = !!g.late;
      say(d, 'me', c.label.replace(/^「|」$/g, ''));
      delete g.choices;
      if (late) {
        // 期限のあとに返しても、信頼は上がらない
        choose(d, { ...c, client: Math.min(0, c.client ?? 0), home: Math.min(0, c.home ?? 0), mark: c.mark && { ...c.mark, g: Math.min(1, c.mark.g) as 0 | 1, why: `${c.mark.why}（返事が期限を過ぎていました）` } });
      } else choose(d, c);
      if (c.then) d.later.push({ at: d.t + (c.min ?? 0) + 2, who: g.who as Who, text: c.then });
      addSkill(d, 'kaiwa', c.mark?.g === 2 ? 1 : 0);
      pass(d, 2 + (c.min ?? 0));
      break;
    }
    case 'open': {
      const s = d.tasks.find((x) => x.id === a.id);
      if (!s || s.status === 'hidden' || s.status === 'done') return prev;
      const switching = d.current !== null && d.current !== a.id;
      d.current = a.id;
      s.opened = true;
      // 別の仕事への切りかえには、思い出す時間がかかる
      if (switching) pass(d, 3);
      break;
    }
    case 'close':
      d.current = null;
      break;
    case 'rest':
      d.rests++;
      d.hp = clamp(d.hp + (d.rests <= 3 ? 9 : 4));
      d.mp = clamp(d.mp + (d.rests <= 3 ? 7 : 3));
      if (d.rests === 1) d.marks.push({ axis: 'taichou', g: 2, why: '区切りで席を立てています。', label: '休憩' });
      if (d.rests > 4) d.client = clamp(d.client - 2);
      pass(d, 10);
      break;
    case 'wait':
      pass(d, 15);
      break;
    case 'leave':
      if (d.t < TEIJI) return prev;
      leave(d);
      break;
    default:
      onTask(d, a);
  }
  if (d.phase === 'work' && !d.scene && d.queue.length) d.scene = d.queue.shift()!;
  return d;
}

function beginWork(d: Day, wasted: number): void {
  const lateMin = d.style === 'office' && d.flags.girigiri ? 14 : 0;
  d.phase = 'work';
  d.clockIn = 540 + lateMin;
  d.t = d.clockIn;
  makePlan(d);
  if (lateMin && !d.flags.renraku) d.client = clamp(d.client - 4);
  say(d, 'bot', `業務を開始しました（${clock(d.clockIn)}・${d.style === 'office' ? '出社' : '在宅'}）。`);
  pass(d, wasted + 1);
}

export { aiAllowed };
