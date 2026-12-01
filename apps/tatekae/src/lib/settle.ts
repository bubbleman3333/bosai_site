/**
 * 精算の計算。すべて基準通貨の最小単位（整数）で行い、合計が 1 単位もずれないようにする。
 *
 * 1. 立替ごとに、換算した総額を対象者へ配る（allocate）。端数は「負担する人」か最大剰余法で配る
 * 2. メンバーごとの収支（払った − 負担 ± 精算済み送金）を出す（balances）
 * 3. 収支を 0 にする送金を、回数が最少になるように組む（minTransfers）
 */
import { convertMinor } from './money.ts';
import type { Expense, Group, Member, RemainderRule, Transfer } from './types.ts';

const EPS = 1e-9;

/**
 * total を weights の比で配る。
 * - unit: 1 人あたりの額をこの単位の倍数に切り下げる（10 円単位など）
 * - bearer: 割り切れずに残った分をまとめて負担する人。null なら 1 単位ずつ、端数の大きい人から順に配る
 * 戻り値の合計は必ず total。重み 0 の人は含めない
 */
export function allocate(
  total: number,
  weights: ReadonlyArray<readonly [string, number]>,
  unit = 1,
  bearer: string | null = null,
): Record<string, number> {
  if (!Number.isSafeInteger(total)) throw new Error('total must be an integer');
  const entries = weights.filter(([, w]) => Number.isFinite(w) && w > 0);
  const out: Record<string, number> = {};
  if (entries.length === 0) return out;
  const W = entries.reduce((s, [, w]) => s + w, 0);
  const u = Math.max(1, Math.floor(unit));
  const sign = total < 0 ? -1 : 1;
  const abs = Math.abs(total);
  const frac: Array<[string, number, number]> = [];
  let used = 0;
  entries.forEach(([id, w], i) => {
    const exact = (abs * w) / W;
    const base = Math.floor(exact / u + EPS) * u;
    out[id] = base;
    used += base;
    frac.push([id, exact - base, i]);
  });
  let rem = abs - used;
  if (rem > 0) {
    if (bearer !== null && bearer in out) {
      out[bearer] += rem;
    } else {
      frac.sort((a, b) => (Math.abs(b[1] - a[1]) > EPS ? b[1] - a[1] : a[2] - b[2]));
      for (let k = 0; rem > 0; k++) {
        const g = Math.min(u, rem);
        out[frac[k % frac.length][0]] += g;
        rem -= g;
      }
    }
  }
  if (sign < 0) for (const id of Object.keys(out)) out[id] = -out[id];
  return out;
}

/** 立替の通貨の換算レート。基準通貨なら 1、未登録なら null */
export function rateOf(group: Pick<Group, 'base' | 'currencies'>, code: string): number | null {
  if (code === group.base) return 1;
  const c = group.currencies.find((x) => x.code === code);
  return c && c.rate > 0 ? c.rate : null;
}

/** 立替の総額を基準通貨の最小単位で */
export function expenseTotal(e: Expense, group: Pick<Group, 'base' | 'currencies'>): number {
  const rate = rateOf(group, e.currency);
  if (rate === null) throw new Error(`換算レートが未設定の通貨です: ${e.currency}`);
  return convertMinor(e.amount, e.currency, group.base, rate);
}

/** 対象者と重み（split の種類に応じて） */
export function splitWeights(e: Expense): Array<[string, number]> {
  const s = e.split;
  if (s.mode === 'equal') return [...new Set(s.memberIds)].map((id) => [id, 1]);
  if (s.mode === 'amount') return Object.entries(s.shares);
  return Object.entries(s.weights);
}

export function participants(e: Expense): string[] {
  return splitWeights(e)
    .filter(([, w]) => w > 0)
    .map(([id]) => id);
}

function resolveBearer(rule: RemainderRule, e: Expense, ids: string[]): string | null {
  const id = rule === 'payer' ? e.payerId : rule === 'auto' ? null : rule;
  return id !== null && ids.includes(id) ? id : null;
}

/** 立替 1 件の、メンバーごとの負担額（基準通貨の最小単位）。合計は expenseTotal と一致する */
export function expenseShares(e: Expense, group: Group): Record<string, number> {
  const total = expenseTotal(e, group);
  const weights = splitWeights(e);
  const ids = weights.filter(([, w]) => w > 0).map(([id]) => id);
  const bearer = resolveBearer(e.remainder ?? group.remainder, e, ids);
  // 金額指定は指定どおりに割る（単位の丸めはしない。換算で出た端数だけ配る）
  const unit = e.split.mode === 'amount' ? 1 : group.unit;
  return allocate(total, weights, unit, bearer);
}

/** 立替の入力チェック。問題がなければ空配列 */
export function validateExpense(e: Expense, group: Group): string[] {
  const errors: string[] = [];
  const memberIds = new Set(group.members.map((m) => m.id));
  if (!memberIds.has(e.payerId)) errors.push('立て替えた人を選んでください');
  if (!Number.isSafeInteger(e.amount) || e.amount <= 0) errors.push('金額を正しく入力してください');
  if (rateOf(group, e.currency) === null) errors.push('この通貨の換算レートを設定してください');
  const ws = splitWeights(e).filter(([, w]) => w > 0);
  if (ws.length === 0) errors.push('対象のメンバーを 1 人以上選んでください');
  if (ws.some(([id]) => !memberIds.has(id))) errors.push('メンバーにいない人が含まれています');
  if (e.split.mode === 'amount') {
    const sum = Object.values(e.split.shares).reduce((s, v) => s + (v > 0 ? v : 0), 0);
    if (Object.values(e.split.shares).some((v) => !Number.isSafeInteger(v) || v < 0)) errors.push('各自の金額を正しく入力してください');
    else if (sum !== e.amount) errors.push('各自の金額の合計が総額と一致しません');
  }
  if (e.split.mode === 'ratio' && Object.values(e.split.weights).some((v) => !Number.isFinite(v) || v < 0)) {
    errors.push('比率は 0 以上の数で入力してください');
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(e.date)) errors.push('日付を入力してください');
  return errors;
}

export type Balance = {
  memberId: string;
  /** 立て替えた額の合計 */
  paid: number;
  /** 自分の負担額の合計 */
  owed: number;
  /** 精算済みとして送った額 − 受け取った額 */
  settled: number;
  /** 正: 受け取る側 / 負: 払う側 */
  net: number;
};

export function balances(group: Group): Balance[] {
  const map = new Map<string, Balance>(group.members.map((m) => [m.id, { memberId: m.id, paid: 0, owed: 0, settled: 0, net: 0 }]));
  const get = (id: string) => map.get(id);
  for (const e of group.expenses) {
    const payer = get(e.payerId);
    if (!payer) continue;
    let shares: Record<string, number>;
    try {
      shares = expenseShares(e, group);
    } catch {
      continue;
    }
    payer.paid += Object.values(shares).reduce((s, v) => s + v, 0);
    for (const [id, v] of Object.entries(shares)) {
      const b = get(id);
      if (b) b.owed += v;
      else payer.owed += v; // 削除済みメンバー分は立て替えた人が持つ（合計を崩さない）
    }
  }
  for (const s of group.settlements) {
    const f = get(s.from);
    const t = get(s.to);
    if (!f || !t) continue;
    f.settled += s.amount;
    t.settled -= s.amount;
  }
  for (const b of map.values()) b.net = b.paid - b.owed + b.settled;
  return [...map.values()];
}

/** 総額（基準通貨）。換算できない立替は除く */
export function groupTotal(group: Group): number {
  let sum = 0;
  for (const e of group.expenses) {
    try {
      sum += expenseTotal(e, group);
    } catch {
      /* 換算できない立替は数えない */
    }
  }
  return sum;
}

/** 厳密に最少回数を求める人数の上限（2^n の計算になるため） */
export const EXACT_LIMIT = 16;

/** 貸し借りの多い順に 1 件ずつ相殺する（各段で少なくとも 1 人が 0 になる） */
function greedy(items: Array<{ id: string; net: number; order: number }>): Transfer[] {
  const cred = items.filter((x) => x.net > 0).map((x) => ({ ...x }));
  const debt = items.filter((x) => x.net < 0).map((x) => ({ ...x, net: -x.net }));
  const byAmount = (a: { net: number; order: number }, b: { net: number; order: number }) => b.net - a.net || a.order - b.order;
  const out: Transfer[] = [];
  while (cred.length && debt.length) {
    cred.sort(byAmount);
    debt.sort(byAmount);
    const c = cred[0];
    const d = debt[0];
    const amt = Math.min(c.net, d.net);
    out.push({ from: d.id, to: c.id, amount: amt });
    c.net -= amt;
    d.net -= amt;
    if (c.net === 0) cred.shift();
    if (d.net === 0) debt.shift();
  }
  return out;
}

/**
 * 収支を 0 にする送金の一覧（回数が最少）。
 * 人数 k の「合計 0 のかたまり」は k−1 回で精算できるので、
 * かたまりの数を最大にする分け方を部分集合 DP で求める（0 でない人が EXACT_LIMIT 人まで）。
 * それより多いときは貪欲法（回数は人数−1 以下）。
 */
export function minTransfers(nets: ReadonlyArray<{ id: string; net: number }>): Transfer[] {
  const total = nets.reduce((s, x) => s + x.net, 0);
  if (total !== 0) throw new Error('収支の合計が 0 になっていません');
  const items = nets.map((x, order) => ({ ...x, order })).filter((x) => x.net !== 0);
  const n = items.length;
  if (n === 0) return [];
  const sortOut = (ts: Transfer[]) => {
    const ord = new Map(items.map((x) => [x.id, x.order]));
    return ts.sort((a, b) => ord.get(a.from)! - ord.get(b.from)! || ord.get(a.to)! - ord.get(b.to)!);
  };
  if (n > EXACT_LIMIT) return sortOut(greedy(items));

  const size = 1 << n;
  const sum = new Float64Array(size);
  const dp = new Int16Array(size);
  for (let mask = 1; mask < size; mask++) {
    const low = mask & -mask;
    const i = 31 - Math.clz32(low);
    sum[mask] = sum[mask ^ low] + items[i].net;
    let best = 0;
    for (let m = mask; m; m &= m - 1) {
      const b = m & -m;
      const v = dp[mask ^ b];
      if (v > best) best = v;
    }
    dp[mask] = best + (sum[mask] === 0 ? 1 : 0);
  }
  // 復元: 全体から 1 人ずつ外していき、外した順の逆に並べると、和が 0 になる位置で区切れる
  const order: number[] = [];
  let mask = size - 1;
  while (mask) {
    const z = sum[mask] === 0 ? 1 : 0;
    let pick = -1;
    for (let m = mask; m; m &= m - 1) {
      const b = m & -m;
      if (dp[mask ^ b] + z === dp[mask]) {
        pick = 31 - Math.clz32(b);
        break;
      }
    }
    order.push(pick);
    mask ^= 1 << pick;
  }
  order.reverse();
  const out: Transfer[] = [];
  let chunk: typeof items = [];
  let acc = 0;
  for (const i of order) {
    chunk.push(items[i]);
    acc += items[i].net;
    if (acc === 0) {
      out.push(...greedy(chunk));
      chunk = [];
    }
  }
  return sortOut(out);
}

export type Plan = { balances: Balance[]; transfers: Transfer[]; total: number };

export function settlementPlan(group: Group): Plan {
  const bs = balances(group);
  return { balances: bs, transfers: minTransfers(bs.map((b) => ({ id: b.memberId, net: b.net }))), total: groupTotal(group) };
}

/** メンバー ID → 名前 */
export function nameOf(members: Member[], id: string): string {
  return members.find((m) => m.id === id)?.name ?? '（削除したメンバー）';
}

/** そのメンバーが立替に使われているか（削除できるか） */
export function memberInUse(group: Group, id: string): boolean {
  return (
    group.expenses.some((e) => e.payerId === id || participants(e).includes(id)) ||
    group.settlements.some((s) => s.from === id || s.to === id)
  );
}

/** 端数の単位の選択肢（基準通貨の最小単位で） */
export const UNIT_OPTIONS = [1, 10, 100] as const;
