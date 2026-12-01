/** ページの並べ替え・移動・履歴（元に戻す／やり直す）。DOM に触れない純粋な関数だけ。 */

/**
 * list の中から ids の要素を取り出し、「元の list で to 番目の前」に差しこむ。
 * to は取り出す前の位置で数える（ドラッグ中に見えている隙間の位置そのまま）。
 * 取り出す要素の相対順は保つ。
 */
export function moveItems<T>(list: T[], pick: (x: T) => boolean, to: number): T[] {
  const moving = list.filter(pick);
  if (moving.length === 0) return list;
  let insertAt = 0;
  for (let i = 0; i < Math.min(to, list.length); i++) if (!pick(list[i])) insertAt++;
  const rest = list.filter((x) => !pick(x));
  return [...rest.slice(0, insertAt), ...moving, ...rest.slice(insertAt)];
}

/** 選んだ要素をまとめて 1 つ前（delta=-1）／後ろ（+1）へずらす。端にあるときは動かさない */
export function nudge<T>(list: T[], pick: (x: T) => boolean, delta: -1 | 1): T[] {
  const idx = list.map((x, i) => (pick(x) ? i : -1)).filter((i) => i >= 0);
  if (idx.length === 0) return list;
  if (delta < 0 && idx[0] === 0) return list;
  if (delta > 0 && idx[idx.length - 1] === list.length - 1) return list;
  const out = list.slice();
  const order = delta < 0 ? idx : idx.slice().reverse();
  for (const i of order) {
    const j = i + delta;
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * ファイル単位の並べ替え: groupOf でまとめたブロック（最初に出てくる順）の順番を order に変える。
 * ブロックの中の順番は保つ。order に無いグループは末尾に元の順で残る。
 */
export function reorderGroups<T>(list: T[], groupOf: (x: T) => string, order: string[]): T[] {
  const buckets = new Map<string, T[]>();
  for (const x of list) {
    const g = groupOf(x);
    if (!buckets.has(g)) buckets.set(g, []);
    buckets.get(g)!.push(x);
  }
  const out: T[] = [];
  for (const g of order) if (buckets.has(g)) out.push(...buckets.get(g)!), buckets.delete(g);
  for (const xs of buckets.values()) out.push(...xs);
  return out;
}

/** 出てくる順のグループ一覧 */
export function groupOrder<T>(list: T[], groupOf: (x: T) => string): string[] {
  const seen: string[] = [];
  for (const x of list) {
    const g = groupOf(x);
    if (!seen.includes(g)) seen.push(g);
  }
  return seen;
}

/** 配列の要素を from から to へ動かす（ファイル一覧の上下ボタン・ドラッグ用） */
export function arrayMove<T>(arr: T[], from: number, to: number): T[] {
  if (from === to || from < 0 || from >= arr.length) return arr;
  const out = arr.slice();
  const [x] = out.splice(from, 1);
  out.splice(Math.max(0, Math.min(out.length, to)), 0, x);
  return out;
}

/** 回転角を 0/90/180/270 にそろえる */
export const normRot = (deg: number) => (((Math.round(deg / 90) * 90) % 360) + 360) % 360;

export type History<T> = { past: T[]; present: T; future: T[] };

export const LIMIT = 100;

export function initHistory<T>(present: T): History<T> {
  return { past: [], present, future: [] };
}

/** 新しい状態を積む（同じ参照なら何もしない）。やり直しの履歴は消える */
export function push<T>(h: History<T>, next: T): History<T> {
  if (next === h.present) return h;
  const past = [...h.past, h.present];
  return { past: past.length > LIMIT ? past.slice(past.length - LIMIT) : past, present: next, future: [] };
}

export function undo<T>(h: History<T>): History<T> {
  if (h.past.length === 0) return h;
  return { past: h.past.slice(0, -1), present: h.past[h.past.length - 1], future: [h.present, ...h.future] };
}

export function redo<T>(h: History<T>): History<T> {
  if (h.future.length === 0) return h;
  return { past: [...h.past, h.present], present: h.future[0], future: h.future.slice(1) };
}
