/**
 * チーム分け。
 * - チームの人数の差は最大 1 人
 * - リーダーは別々のチームに 1 人ずつ（リーダーがチーム数より多いときはエラー）
 * - 「一緒にしたくない組み合わせ」はできるかぎり別のチームに
 * - グループ（男女など）の人数と、経験・レベルの合計をできるかぎりそろえる
 * まずスネーク順（1→k→1 の折り返し）で配り、そのあと 2 人の入れ替えで条件の違反とばらつきを減らす（山登り法）。
 * 乱数はすべて rng.ts（crypto）から。
 */
import type { Member } from './roster.ts';
import { cryptoSource, randInt, shuffle, type Source } from './rng.ts';
import { nameKey } from './roster.ts';

export type TeamOptions = {
  teamCount: number;
  balanceGroup: boolean;
  balanceLevel: boolean;
  /** リーダーの名前 */
  leaders: string[];
  /** 一緒にしたくない組み合わせ（名前の組） */
  avoid: Array<[string, string]>;
};

export type TeamResult = {
  teams: Member[][];
  /** 守れなかった「一緒にしたくない」組み合わせ */
  violations: Array<[string, string]>;
  /** 見つからなかった名前（リーダー・組み合わせの指定で名簿にない名前） */
  unknown: string[];
  /** リーダーになった人（名簿の表記） */
  leaders?: string[];
  error?: string;
};

/** 「佐藤-鈴木」「佐藤 と 鈴木」「佐藤,鈴木」の行を組にする */
export function parseAvoid(text: string): Array<[string, string]> {
  const out: Array<[string, string]> = [];
  for (const line of text.split(/\r?\n/)) {
    const parts = line
      .split(/\s*(?:[-－ー‐―〜~,、，/／×xX＆&]|と)\s*/)
      .map((s) => s.trim())
      .filter(Boolean);
    // 3 人以上を並べたら、全員どうしを別々に
    for (let i = 0; i < parts.length; i++) for (let j = i + 1; j < parts.length; j++) out.push([parts[i], parts[j]]);
  }
  return out;
}

export const parseNameList = (text: string) =>
  text
    .split(/[\n、，,]/)
    .map((s) => s.trim())
    .filter(Boolean);

type Ctx = {
  n: number;
  k: number;
  members: Member[];
  fixed: boolean[];
  avoidAdj: Set<number>[];
  groups: string[];
  opt: TeamOptions;
};

function cost(assign: number[], c: Ctx): { total: number; violations: number } {
  let violations = 0;
  for (let i = 0; i < c.n; i++) for (const j of c.avoidAdj[i]) if (j > i && assign[i] === assign[j]) violations++;
  let spread = 0;
  if (c.opt.balanceGroup && c.groups.length > 1) {
    for (const g of c.groups) {
      const cnt = new Array(c.k).fill(0);
      for (let i = 0; i < c.n; i++) if (c.members[i].group === g) cnt[assign[i]]++;
      spread += (Math.max(...cnt) - Math.min(...cnt)) * 10;
    }
  }
  if (c.opt.balanceLevel) {
    const sum = new Array(c.k).fill(0);
    for (let i = 0; i < c.n; i++) sum[assign[i]] += c.members[i].level;
    spread += (Math.max(...sum) - Math.min(...sum)) * 4;
  }
  return { total: violations * 1000 + spread, violations };
}

export function makeTeams(members: Member[], opt: TeamOptions, src: Source = cryptoSource): TeamResult {
  const n = members.length;
  const k = Math.max(1, Math.min(Math.floor(opt.teamCount), n || 1));
  if (n === 0) return { teams: [], violations: [], unknown: [], error: '名簿に名前を入れてください' };
  if (opt.teamCount > n) return { teams: [], violations: [], unknown: [], error: `${n} 人を ${opt.teamCount} チームには分けられません（チーム数を ${n} 以下に）` };

  const idx = new Map<string, number>();
  members.forEach((m, i) => idx.set(nameKey(m.name), i));
  const unknown: string[] = [];
  const find = (s: string) => {
    const i = idx.get(nameKey(s));
    if (i === undefined) unknown.push(s);
    return i;
  };

  const leaderIdx = [...new Set(opt.leaders.map(find).filter((i): i is number => i !== undefined))];
  if (leaderIdx.length > k) return { teams: [], violations: [], unknown, error: `リーダーが ${leaderIdx.length} 人いますが、チームは ${k} つです（リーダーは各チーム 1 人まで）` };

  const avoidAdj = members.map(() => new Set<number>());
  for (const [a, b] of opt.avoid) {
    const i = find(a);
    const j = find(b);
    if (i === undefined || j === undefined || i === j) continue;
    avoidAdj[i].add(j);
    avoidAdj[j].add(i);
  }
  const groups = [...new Set(members.map((m) => m.group).filter(Boolean))];
  const ctx: Ctx = { n, k, members, fixed: members.map(() => false), avoidAdj, groups, opt };

  // チームの定員（差は最大 1）。どのチームが多くなるかもランダムに
  const base = Math.floor(n / k);
  const extra = n % k;
  const bigTeams = new Set(shuffle(Array.from({ length: k }, (_, i) => i), src).slice(0, extra));
  const cap = Array.from({ length: k }, (_, t) => base + (bigTeams.has(t) ? 1 : 0));

  const assign = new Array<number>(n).fill(-1);
  const size = new Array<number>(k).fill(0);
  // リーダーをランダムなチームに 1 人ずつ
  const teamOrder = shuffle(Array.from({ length: k }, (_, i) => i), src);
  leaderIdx.forEach((li, t) => {
    assign[li] = teamOrder[t];
    size[teamOrder[t]]++;
    ctx.fixed[li] = true;
  });

  // 残りを、グループごと・レベルの高い順（同じレベルはランダム）に並べ、スネーク順に配る
  const rest = shuffle(
    members.map((_, i) => i).filter((i) => assign[i] < 0),
    src,
  );
  if (opt.balanceGroup || opt.balanceLevel) {
    const gi = (i: number) => (opt.balanceGroup ? groups.indexOf(members[i].group) : 0);
    rest.sort((a, b) => gi(a) - gi(b) || (opt.balanceLevel ? members[b].level - members[a].level : 0));
  }
  let t = 0;
  let dir = 1;
  const snake = shuffle(Array.from({ length: k }, (_, i) => i), src);
  for (const i of rest) {
    // 空きのあるチームが見つかるまで進む
    let guard = 0;
    while (size[snake[t]] >= cap[snake[t]] && guard++ < 2 * k) {
      t += dir;
      if (t >= k || t < 0) {
        dir = -dir;
        t += dir;
      }
    }
    assign[i] = snake[t];
    size[snake[t]]++;
    t += dir;
    if (t >= k || t < 0) {
      dir = -dir;
      t += dir;
    }
  }

  // 山登り: 違うチームの 2 人（リーダー以外）を入れ替えて、悪くならなければ採用
  const movable = members.map((_, i) => i).filter((i) => !ctx.fixed[i]);
  let cur = cost(assign, ctx);
  const iters = Math.min(30000, 3000 + n * n * 4);
  if (movable.length >= 2 && k > 1 && (cur.total > 0 || opt.balanceGroup || opt.balanceLevel)) {
    for (let it = 0; it < iters && cur.total > 0; it++) {
      const a = movable[randInt(movable.length, src)];
      const b = movable[randInt(movable.length, src)];
      if (assign[a] === assign[b]) continue;
      const ta = assign[a];
      assign[a] = assign[b];
      assign[b] = ta;
      const next = cost(assign, ctx);
      if (next.total <= cur.total) cur = next;
      else {
        assign[b] = assign[a];
        assign[a] = ta;
      }
    }
  }

  const teams: Member[][] = Array.from({ length: k }, () => []);
  // 各チームの中は、リーダーを先頭に、あとは名簿の順
  const order = members.map((_, i) => i).sort((a, b) => Number(ctx.fixed[b]) - Number(ctx.fixed[a]) || a - b);
  for (const i of order) teams[assign[i]].push(members[i]);
  const violations: Array<[string, string]> = [];
  for (let i = 0; i < n; i++) for (const j of avoidAdj[i]) if (j > i && assign[i] === assign[j]) violations.push([members[i].name, members[j].name]);
  return { teams, violations, unknown: [...new Set(unknown)], leaders: leaderIdx.map((i) => members[i].name) };
}

/** チームの名前（A〜Z、それ以降は数字） */
export const teamLabel = (i: number) => (i < 26 ? `チーム ${String.fromCharCode(65 + i)}` : `チーム ${i + 1}`);

/** 1 チームの人数から、チーム数を出す */
export const teamsBySize = (n: number, perTeam: number) => Math.max(1, Math.round(n / Math.max(1, perTeam)));
