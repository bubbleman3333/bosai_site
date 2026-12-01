/** 採点モードの記録: 連続日数・ベストタイム・苦手の分析・まちがえた問題 */
import type { Problem } from '../gen/types.ts';

export type Session = {
  at: number;
  topic: string;
  title: string;
  total: number;
  correct: number;
  ms: number;
  /** 分類ごとの [正解数, 問題数] */
  tags: Record<string, [number, number]>;
};

export const MAX_RECORDS = 300;
export const MAX_MISSED = 50;

export const localDay = (t: number) => {
  const d = new Date(t);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
};

const dayNum = (ymd: string) => {
  const [y, m, d] = ymd.split('-').map(Number);
  return Math.round(Date.UTC(y, m - 1, d) / 86400000);
};

/** 連続日数: 今日（まだなら昨日）からさかのぼって、毎日 1 回以上取り組んだ日数 */
export function streak(records: Session[], now: number): { days: number; today: boolean } {
  const days = new Set(records.map((r) => dayNum(localDay(r.at))));
  const t = dayNum(localDay(now));
  const today = days.has(t);
  let cur = today ? t : t - 1;
  let n = 0;
  while (days.has(cur)) {
    n++;
    cur--;
  }
  return { days: n, today };
}

/** 苦手の分析: 最近の記録から分類ごとの正答率（低い順）。少なすぎる分類は出さない */
export function weakTags(records: Session[], recent = 30, minTotal = 3): { tag: string; ok: number; total: number; rate: number }[] {
  const agg = new Map<string, [number, number]>();
  for (const r of records.slice(-recent)) {
    for (const [tag, [ok, total]] of Object.entries(r.tags)) {
      const a = agg.get(tag) ?? [0, 0];
      agg.set(tag, [a[0] + ok, a[1] + total]);
    }
  }
  return [...agg.entries()]
    .filter(([, [, total]]) => total >= minTotal)
    .map(([tag, [ok, total]]) => ({ tag, ok, total, rate: ok / total }))
    .sort((a, b) => a.rate - b.rate || b.total - a.total);
}

/** 同じプリント（題名）で全問正解したときの一番速いタイム */
export function bestTime(records: Session[], title: string): number | null {
  const ms = records.filter((r) => r.title === title && r.correct === r.total && r.total > 0).map((r) => r.ms);
  return ms.length ? Math.min(...ms) : null;
}

export function tagStats(problems: Problem[], results: boolean[]): Record<string, [number, number]> {
  const out: Record<string, [number, number]> = {};
  problems.forEach((p, i) => {
    const a = out[p.tag] ?? [0, 0];
    out[p.tag] = [a[0] + (results[i] ? 1 : 0), a[1] + 1];
  });
  return out;
}

/** まちがえた問題を足す（同じ問題は 1 つに。新しいものを後ろに、上限で古いものから消す） */
export function pushMissed(prev: Problem[], add: Problem[]): Problem[] {
  const keys = new Set(add.map((p) => p.key));
  return [...prev.filter((p) => !keys.has(p.key)), ...add].slice(-MAX_MISSED);
}

/** 正解した問題を「まちがえた問題」から外す */
export function dropMissed(prev: Problem[], solved: Problem[]): Problem[] {
  const keys = new Set(solved.map((p) => p.key));
  return prev.filter((p) => !keys.has(p.key));
}

export function fmtMs(ms: number): string {
  const s = Math.max(0, Math.round(ms / 1000));
  return `${Math.floor(s / 60)}分${String(s % 60).padStart(2, '0')}秒`;
}

export function sanitizeRecords(v: unknown): Session[] {
  if (!Array.isArray(v)) return [];
  return v
    .filter((r): r is Session => typeof r === 'object' && r !== null && typeof (r as Session).at === 'number' && typeof (r as Session).total === 'number')
    .map((r) => ({ ...r, tags: typeof r.tags === 'object' && r.tags ? r.tags : {} }))
    .slice(-MAX_RECORDS);
}
