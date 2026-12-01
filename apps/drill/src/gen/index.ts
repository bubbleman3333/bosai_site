/** 設定 → 問題の一覧。同じ設定・同じシードなら、いつでも同じ問題になる */
import { createRng } from '../lib/rng.ts';
import type { Settings } from '../lib/settings.ts';
import { topicById } from './topics.ts';
import type { Problem } from './types.ts';

/** 乱数の種: シード＋単元＋細かい設定（問題数は入れない: 問題数を変えても最初の問題は同じ） */
export function seedKey(s: Settings): string {
  return `${s.seed}|${s.topic}|${JSON.stringify(s.opts[s.topic] ?? {})}|${s.layout[s.topic] ?? 'expr'}`;
}

export function generate(s: Settings): Problem[] {
  const t = topicById(s.topic);
  if (!t.gen) return [];
  const rng = createRng(seedKey(s));
  const o = s.opts[s.topic] ?? t.levels[0]?.opts ?? {};
  const layout = s.layout[s.topic] ?? 'expr';
  const out: Problem[] = [];
  const seen = new Set<string>();
  for (let i = 0; i < s.count; i++) {
    let p = t.gen(rng, o, layout, i);
    // 同じ問題が続かないように引き直す（組み合わせが少ない設定では重複を許す）
    for (let k = 0; k < 30 && seen.has(p.key); k++) p = t.gen(rng, o, layout, i);
    if (seen.has(p.key) && seen.size > 0) {
      // 組み合わせを使い切ったら、また最初から重複なしで
      const all = out.length;
      if (all >= 1) seen.clear();
    }
    seen.add(p.key);
    out.push(p);
  }
  return out;
}

/** まちがえた問題をもう一度（保存した問題そのものを使う） */
export function reviveProblems(list: unknown): Problem[] {
  if (!Array.isArray(list)) return [];
  return list.filter((p): p is Problem => typeof p === 'object' && p !== null && Array.isArray((p as Problem).fields) && typeof (p as Problem).view === 'string').slice(0, 50);
}
