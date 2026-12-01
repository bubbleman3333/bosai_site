/**
 * インターバル（HIIT・タバタ式）とポモドーロの区間の計算。
 * 経過時間（開始時刻との差）から、いまどの区間の何秒目かを毎回求める。
 */
import { MIN, SEC } from './duration.ts';

export type Plan = {
  /** 準備（最初のカウントダウン） */
  prep: number;
  /** 運動（集中） */
  work: number;
  /** 休憩 */
  rest: number;
  /** 回数 */
  rounds: number;
  /** 長い休憩（0 でなし） */
  longRest: number;
  /** 何回ごとに長い休憩か（0 でなし） */
  longEvery: number;
  /** 最後のクールダウン（0 でなし） */
  cool: number;
};

export type PresetId = 'tabata' | 'hiit30' | 'hiit45' | 'pomodoro' | 'pomodoro50';

export const PRESETS: Record<PresetId, { name: string; plan: Plan; workLabel: string; restLabel: string }> = {
  tabata: { name: 'タバタ式（20秒×8）', plan: { prep: 10 * SEC, work: 20 * SEC, rest: 10 * SEC, rounds: 8, longRest: 0, longEvery: 0, cool: 0 }, workLabel: '運動', restLabel: '休憩' },
  hiit30: { name: 'HIIT 30秒／30秒×10', plan: { prep: 10 * SEC, work: 30 * SEC, rest: 30 * SEC, rounds: 10, longRest: 0, longEvery: 0, cool: 0 }, workLabel: '運動', restLabel: '休憩' },
  hiit45: { name: 'HIIT 45秒／15秒×8', plan: { prep: 10 * SEC, work: 45 * SEC, rest: 15 * SEC, rounds: 8, longRest: 0, longEvery: 0, cool: 0 }, workLabel: '運動', restLabel: '休憩' },
  pomodoro: { name: 'ポモドーロ（25分＋5分×4）', plan: { prep: 0, work: 25 * MIN, rest: 5 * MIN, rounds: 4, longRest: 15 * MIN, longEvery: 4, cool: 0 }, workLabel: '集中', restLabel: '休憩' },
  pomodoro50: { name: '50分集中＋10分休憩×3', plan: { prep: 0, work: 50 * MIN, rest: 10 * MIN, rounds: 3, longRest: 0, longEvery: 0, cool: 0 }, workLabel: '集中', restLabel: '休憩' },
};

export const DEFAULT_PLAN: Plan = PRESETS.tabata.plan;

export type SegKind = 'prep' | 'work' | 'rest' | 'long' | 'cool';
export type Segment = { kind: SegKind; round: number; start: number; dur: number };

const clampMs = (x: unknown, min: number, max: number, def: number) => {
  const n = typeof x === 'number' && Number.isFinite(x) ? Math.round(x) : def;
  return Math.min(max, Math.max(min, n));
};

/** 壊れた値・範囲外を直す */
export function sanitizePlan(p: unknown): Plan {
  const o = (p && typeof p === 'object' ? p : {}) as Partial<Plan>;
  return {
    prep: clampMs(o.prep, 0, 10 * MIN, DEFAULT_PLAN.prep),
    work: clampMs(o.work, SEC, 3 * 60 * MIN, DEFAULT_PLAN.work),
    rest: clampMs(o.rest, 0, 60 * MIN, DEFAULT_PLAN.rest),
    rounds: clampMs(o.rounds, 1, 99, DEFAULT_PLAN.rounds),
    longRest: clampMs(o.longRest, 0, 60 * MIN, 0),
    longEvery: clampMs(o.longEvery, 0, 99, 0),
    cool: clampMs(o.cool, 0, 60 * MIN, 0),
  };
}

/**
 * 区間の並び。運動と休憩をくり返し、longEvery 回ごとに休憩を長い休憩にする。
 * 最後の回のあとの休憩は入れない（ただし長い休憩の区切りにあたるときは入れる。ポモドーロの 4 回目のあとの長い休憩）。
 */
export function segments(plan: Plan): Segment[] {
  const out: Segment[] = [];
  let t = 0;
  const push = (kind: SegKind, round: number, dur: number) => {
    if (dur <= 0) return;
    out.push({ kind, round, start: t, dur });
    t += dur;
  };
  push('prep', 0, plan.prep);
  for (let r = 1; r <= plan.rounds; r++) {
    push('work', r, plan.work);
    const isLong = plan.longEvery > 0 && plan.longRest > 0 && r % plan.longEvery === 0;
    if (r < plan.rounds) push(isLong ? 'long' : 'rest', r, isLong ? plan.longRest : plan.rest);
    else if (isLong) push('long', r, plan.longRest);
  }
  push('cool', plan.rounds, plan.cool);
  return out;
}

export const totalDuration = (plan: Plan) => segments(plan).reduce((a, s) => a + s.dur, 0);

export type IntervalNow = {
  /** 区間の番号（終わったら segs.length） */
  index: number;
  seg: Segment | null;
  /** いまの区間の残り（ms） */
  segRemaining: number;
  /** 全体の残り（ms） */
  totalRemaining: number;
  done: boolean;
};

export function intervalAt(segs: Segment[], t: number): IntervalNow {
  const total = segs.reduce((a, s) => a + s.dur, 0);
  if (t >= total || !segs.length) return { index: segs.length, seg: null, segRemaining: 0, totalRemaining: 0, done: true };
  const time = Math.max(0, t);
  // 区間は多くても数百なので線形で十分
  let i = 0;
  while (i < segs.length - 1 && time >= segs[i].start + segs[i].dur) i++;
  const seg = segs[i];
  return { index: i, seg, segRemaining: seg.start + seg.dur - time, totalRemaining: total - time, done: false };
}

export const SEG_LABEL: Record<SegKind, string> = { prep: '準備', work: '運動', rest: '休憩', long: '長い休憩', cool: 'クールダウン' };

/** 集中モード（ポモドーロ）かどうかで「運動」を「集中」と呼ぶ */
export const segLabel = (kind: SegKind, focus: boolean) => (kind === 'work' && focus ? '集中' : SEG_LABEL[kind]);

/** 次の区間への切り替わりで鳴らす音（エポック ms は開始時刻に足して使う）。3・2・1 の合図と切り替わり */
export type Cue = { at: number; kind: 'pip' | 'work' | 'rest' | 'finish'; index: number };

export function cues(segs: Segment[], countdown = true): Cue[] {
  const out: Cue[] = [];
  segs.forEach((s, i) => {
    // 区間の始まり（最初の区間は、押した瞬間なので鳴らさない）
    if (i > 0) out.push({ at: s.start, kind: s.kind === 'work' ? 'work' : 'rest', index: i });
    // 運動が始まる前（準備・休憩の終わり）の 3・2・1
    const next = segs[i + 1];
    if (countdown && next && next.kind === 'work' && s.dur >= 4 * SEC) {
      for (const k of [3, 2, 1]) out.push({ at: s.start + s.dur - k * SEC, kind: 'pip', index: i });
    }
  });
  const end = segs.length ? segs[segs.length - 1].start + segs[segs.length - 1].dur : 0;
  if (segs.length) out.push({ at: end, kind: 'finish', index: segs.length });
  return out.sort((a, b) => a.at - b.at);
}
