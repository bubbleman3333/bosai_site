/**
 * 最近使ったツール。各ツールが開かれたときに、共通の localStorage（同じオリジン）の dougu:v1:recent に記録している
 * （各アプリの src/retention/）。ここでは読むだけ。外部への通信はしない。
 */
import { toolById, type Tool } from '../data/tools.ts';

export const RECENT_KEY = 'dougu:v1:recent';
export const UPDATES_SEEN_KEY = 'dougu:v1:updates-seen';

/** 保存値から、知っているツールだけを新しい順に（重複なし・最大 n 件） */
export function parseRecent(raw: string | null, n = 6): Tool[] {
  try {
    const v = JSON.parse(raw ?? '[]');
    if (!Array.isArray(v)) return [];
    const out: Tool[] = [];
    for (const x of [...v].sort((a, b) => (b?.at ?? 0) - (a?.at ?? 0))) {
      const t = typeof x?.id === 'string' ? toolById(x.id) : undefined;
      if (t && !out.includes(t)) out.push(t);
    }
    return out.slice(0, n);
  } catch {
    return [];
  }
}

/** 更新情報を見た日を進める（戻さない） */
export function nextSeen(prev: string | null, latest: string): string {
  try {
    const p = JSON.parse(prev ?? 'null');
    return typeof p === 'string' && p > latest ? p : latest;
  } catch {
    return latest;
  }
}
