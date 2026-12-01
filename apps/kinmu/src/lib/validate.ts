import { fmtHours, monthDays, workHours, type DayInfo } from './calendar.ts';
import { requiredFor } from './sheet.ts';
import type { Member, Pattern, Sheet } from './types.ts';

export type ViolationType =
  | 'short'
  | 'over'
  | 'wishOff'
  | 'wishShift'
  | 'consecutive'
  | 'nightRest'
  | 'akeRest'
  | 'ngPair'
  | 'maxDays'
  | 'minDays'
  | 'maxHours'
  | 'minHours'
  | 'notAllowed';

export type Violation = {
  type: ViolationType;
  level: 'error' | 'warn';
  day?: number;
  memberId?: string;
  otherId?: string;
  patternId?: string;
  /** 不足人数・超過日数など */
  amount: number;
};

export const VIOLATION_LABEL: Record<ViolationType, string> = {
  short: '人数不足',
  over: '人数超過',
  wishOff: '希望休に勤務',
  wishShift: '希望の勤務と違う',
  consecutive: '連勤の上限超え',
  nightRest: '夜勤明けの休みなし',
  akeRest: '明けの翌日の休みなし',
  ngPair: '同じ日に入れない組み合わせ',
  maxDays: '勤務日数の上限超え',
  minDays: '勤務日数の下限未満',
  maxHours: '勤務時間の上限超え',
  minHours: '勤務時間の下限未満',
  notAllowed: '入れない勤務パターン',
};

/** 自動作成での重み（大きいほど避ける） */
export const WEIGHT: Record<ViolationType, number> = {
  // 人数不足より、メンバーごとの条件（希望休・連勤・相性など）を優先して守る
  short: 1000,
  over: 20,
  wishOff: 5000,
  wishShift: 15,
  consecutive: 5000,
  nightRest: 5000,
  akeRest: 5000,
  ngPair: 5000,
  maxDays: 5000,
  minDays: 150,
  maxHours: 1500,
  minHours: 30,
  notAllowed: 5000,
};

const ERROR_TYPES = new Set<ViolationType>(['short', 'wishOff', 'consecutive', 'nightRest', 'akeRest', 'ngPair', 'maxDays', 'maxHours', 'notAllowed']);

export type Ctx = {
  days: DayInfo[];
  pm: Map<string, Pattern>;
  /** 日（0 始まり）→ パターン id → 必要人数 */
  req: Record<string, number>[];
  hours: Map<string, number>;
};

export function makeCtx(s: Sheet): Ctx {
  const days = monthDays(s.year, s.month);
  const pm = new Map(s.patterns.map((p) => [p.id, p]));
  const hours = new Map(s.patterns.map((p) => [p.id, workHours(p)]));
  const req = days.map((d) => requiredFor(s, d.day, d.dow, !!d.holiday));
  return { days, pm, req, hours };
}

const isWorkKind = (p: Pattern | undefined) => !!p && (p.kind === 'work' || p.kind === 'night');
/** 連勤に数える（明けも夜勤の続きとして数える） */
const isDutyKind = (p: Pattern | undefined) => !!p && (p.kind === 'work' || p.kind === 'night' || p.kind === 'ake');

const allowedFor = (m: Member, p: Pattern) => p.kind === 'off' || p.kind === 'ake' || m.allowed.length === 0 || m.allowed.includes(p.id);

/** シフト表の違反を一覧にする。cells を渡すとその割り当てで調べる（自動作成の途中でも使う） */
export function validate(s: Sheet, cells: Sheet['cells'] = s.cells, ctx: Ctx = makeCtx(s)): Violation[] {
  const out: Violation[] = [];
  const { days, pm, req, hours } = ctx;
  const n = days.length;
  const maxC = s.rules.maxConsecutive;

  // 日ごとの人数
  for (let i = 0; i < n; i++) {
    const count: Record<string, number> = {};
    for (const m of s.members) {
      const v = cells[m.id]?.[i];
      if (v) count[v] = (count[v] ?? 0) + 1;
    }
    for (const [pid, need] of Object.entries(req[i])) {
      const have = count[pid] ?? 0;
      if (have < need) out.push({ type: 'short', level: 'error', day: i + 1, patternId: pid, amount: need - have });
      else if (have > need) out.push({ type: 'over', level: 'warn', day: i + 1, patternId: pid, amount: have - need });
    }
    // 同じ日に入れない組み合わせ
    for (const [a, b] of s.rules.ngPairs) {
      if (isWorkKind(pm.get(cells[a]?.[i])) && isWorkKind(pm.get(cells[b]?.[i]))) out.push({ type: 'ngPair', level: 'error', day: i + 1, memberId: a, otherId: b, amount: 1 });
    }
  }

  for (const m of s.members) {
    const row = cells[m.id] ?? [];
    const wish = s.wishes[m.id] ?? [];
    let workDays = 0;
    let h = 0;
    let run = 0;
    for (let i = 0; i < n; i++) {
      const p = pm.get(row[i]);
      if (isWorkKind(p)) {
        workDays++;
        h += hours.get(p!.id) ?? 0;
      }
      if (p && !allowedFor(m, p)) out.push({ type: 'notAllowed', level: 'error', day: i + 1, memberId: m.id, patternId: p.id, amount: 1 });
      if (wish[i] === 'off' && isDutyKind(p)) out.push({ type: 'wishOff', level: 'error', day: i + 1, memberId: m.id, amount: 1 });
      else if (wish[i] && wish[i] !== 'off' && row[i] !== wish[i]) out.push({ type: 'wishShift', level: 'warn', day: i + 1, memberId: m.id, patternId: wish[i], amount: 1 });
      // 連勤
      if (isDutyKind(p)) {
        run++;
        if (maxC > 0 && run > maxC) out.push({ type: 'consecutive', level: 'error', day: i + 1, memberId: m.id, amount: run - maxC });
      } else run = 0;
      // 夜勤明け
      if (i + 1 < n && p?.kind === 'night' && s.rules.nightRest) {
        const next = pm.get(row[i + 1]);
        if (isWorkKind(next)) out.push({ type: 'nightRest', level: 'error', day: i + 2, memberId: m.id, amount: 1 });
      }
      if (i + 1 < n && p?.kind === 'ake' && s.rules.restAfterAke) {
        const next = pm.get(row[i + 1]);
        if (isDutyKind(next)) out.push({ type: 'akeRest', level: 'error', day: i + 2, memberId: m.id, amount: 1 });
      }
    }
    if (m.maxDays > 0 && workDays > m.maxDays) out.push({ type: 'maxDays', level: 'error', memberId: m.id, amount: workDays - m.maxDays });
    if (m.minDays > 0 && workDays < m.minDays) out.push({ type: 'minDays', level: 'warn', memberId: m.id, amount: m.minDays - workDays });
    if (m.maxHours > 0 && h > m.maxHours + 1e-9) out.push({ type: 'maxHours', level: 'error', memberId: m.id, amount: h - m.maxHours });
    if (m.minHours > 0 && h < m.minHours - 1e-9) out.push({ type: 'minHours', level: 'warn', memberId: m.id, amount: m.minHours - h });
  }
  return out;
}

export const isError = (v: Violation) => ERROR_TYPES.has(v.type);

/** 違反の文章（画面の一覧用） */
export function describe(v: Violation, s: Sheet): string {
  const name = (id?: string) => s.members.find((m) => m.id === id)?.name ?? '（削除されたメンバー）';
  const pat = (id?: string) => s.patterns.find((p) => p.id === id)?.name ?? '';
  const day = v.day ? `${s.month}/${v.day} ` : '';
  switch (v.type) {
    case 'short':
      return `${day}${pat(v.patternId)}が ${v.amount} 人足りません`;
    case 'over':
      return `${day}${pat(v.patternId)}が ${v.amount} 人多いです`;
    case 'wishOff':
      return `${day}${name(v.memberId)}さんの希望休に勤務が入っています`;
    case 'wishShift':
      return `${day}${name(v.memberId)}さんの希望（${pat(v.patternId)}）と違います`;
    case 'consecutive':
      return `${day}${name(v.memberId)}さんが連勤の上限（${s.rules.maxConsecutive} 日）を超えています`;
    case 'nightRest':
      return `${day}${name(v.memberId)}さんの夜勤の翌日に勤務が入っています`;
    case 'akeRest':
      return `${day}${name(v.memberId)}さんの明けの翌日が休みではありません`;
    case 'ngPair':
      return `${day}${name(v.memberId)}さんと${name(v.otherId)}さんが同じ日に入っています`;
    case 'maxDays':
      return `${name(v.memberId)}さんの勤務日数が上限を ${v.amount} 日超えています`;
    case 'minDays':
      return `${name(v.memberId)}さんの勤務日数が下限に ${v.amount} 日足りません`;
    case 'maxHours':
      return `${name(v.memberId)}さんの勤務時間が上限を ${fmtHours(v.amount)} 時間超えています`;
    case 'minHours':
      return `${name(v.memberId)}さんの勤務時間が下限に ${fmtHours(v.amount)} 時間足りません`;
    case 'notAllowed':
      return `${day}${name(v.memberId)}さんは「${pat(v.patternId)}」に入れない設定です`;
  }
}

/** 違反の重みの合計（自動作成の評価に使う） */
export function penalty(vs: Violation[]): number {
  let t = 0;
  for (const v of vs) t += WEIGHT[v.type] * v.amount;
  return t;
}
