/**
 * みんなの結果分布。サーバーが無いので、運営者が計測ツールから書き出した数字を public/stats.json に置く方式。
 * うその数字は出さない: updatedAt があり total >= 100 のときだけ表示する。
 */
export interface Stats {
  updatedAt: string | null;
  total: number;
  counts: Record<string, number>;
}

export const STATS_MIN_TOTAL = 100;

export function parseStats(v: unknown): Stats | null {
  if (!v || typeof v !== 'object') return null;
  const s = v as Stats;
  if (typeof s.total !== 'number' || !s.counts || typeof s.counts !== 'object') return null;
  if (s.updatedAt !== null && typeof s.updatedAt !== 'string') return null;
  return s;
}

export interface StatsRow {
  id: string;
  count: number;
  /** 全体に占める割合（小数 1 桁） */
  pct: number;
  rank: number;
}

export interface StatsView {
  total: number;
  updatedAt: Date;
  rows: StatsRow[];
}

/** 表示用に整える。条件を満たさなければ null（ブロックごと出さない）。同数は typeIds の並び順 */
export function statsView(stats: Stats | null, typeIds: readonly string[]): StatsView | null {
  if (!stats || !stats.updatedAt || stats.total < STATS_MIN_TOTAL) return null;
  // 日付は書かれた日のまま表示する（見る人のタイムゾーンでずらさない）
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(stats.updatedAt);
  if (!m) return null;
  const updatedAt = new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3]));
  const rows = typeIds
    .map((id) => ({ id, count: Math.max(0, Number(stats.counts[id]) || 0) }))
    .sort((a, b) => b.count - a.count || typeIds.indexOf(a.id) - typeIds.indexOf(b.id))
    .map((r, i) => ({ ...r, pct: Math.round((r.count / stats.total) * 1000) / 10, rank: i + 1 }));
  return { total: stats.total, updatedAt, rows };
}
