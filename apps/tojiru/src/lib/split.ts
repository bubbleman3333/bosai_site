/** 分割の計画（どのページをどのファイルにするか）。並べ替えたあとのページ一覧の位置（0 始まり）で考える。 */
import { formatRange, parseRangeGroups } from './range.ts';

export type SplitMode = 'ranges' | 'every' | 'single' | 'bookmarks' | 'cut';

export type SplitOptions = {
  mode: SplitMode;
  /** ranges: 「1-3,4-6,7-」 */
  ranges?: string;
  /** every: ◯ページごと */
  every?: number;
  /** bookmarks: しおりが指す位置（ページ一覧の何番目から始まるか）と見出し */
  bookmarks?: { at: number; title: string }[];
  /** cut: この位置のページの「後ろ」で区切る */
  cuts?: number[];
};

export type SplitPart = { pages: number[]; label: string; title?: string };
export type SplitPlan = { ok: true; parts: SplitPart[] } | { ok: false; error: string };

export const MAX_PARTS = 2000;

const consecutive = (total: number, starts: number[]): number[][] => {
  const s = [...new Set(starts.filter((x) => x > 0 && x < total))].sort((a, b) => a - b);
  const bounds = [0, ...s, total];
  const out: number[][] = [];
  for (let i = 0; i + 1 < bounds.length; i++) out.push(Array.from({ length: bounds[i + 1] - bounds[i] }, (_, k) => bounds[i] + k));
  return out;
};

export function planSplit(total: number, o: SplitOptions): SplitPlan {
  if (total < 1) return { ok: false, error: 'ページがありません' };
  const label = (pages: number[]) => formatRange(pages);
  switch (o.mode) {
    case 'ranges': {
      const r = parseRangeGroups(o.ranges ?? '', total);
      if (!r.ok) return r;
      return { ok: true, parts: r.groups.map((pages, i) => ({ pages, label: r.labels[i] })) };
    }
    case 'every': {
      const n = Math.floor(Number(o.every));
      if (!Number.isFinite(n) || n < 1) return { ok: false, error: '1 以上のページ数を入れてください' };
      if (n >= total) return { ok: false, error: `全部で ${total} ページなので、${n} ページごとでは分かれません` };
      const starts: number[] = [];
      for (let i = n; i < total; i += n) starts.push(i);
      return { ok: true, parts: consecutive(total, starts).map((pages) => ({ pages, label: label(pages) })) };
    }
    case 'single': {
      if (total > MAX_PARTS) return { ok: false, error: `1 ページずつに分けられるのは ${MAX_PARTS} ページまでです` };
      return { ok: true, parts: Array.from({ length: total }, (_, i) => ({ pages: [i], label: `${i + 1}` })) };
    }
    case 'bookmarks': {
      const bm = (o.bookmarks ?? []).filter((b) => b.at >= 0 && b.at < total).sort((a, b) => a.at - b.at);
      if (bm.length === 0) return { ok: false, error: 'しおり（目次）がありません。ほかの分け方を選んでください' };
      const starts = bm.map((b) => b.at);
      const parts = consecutive(total, starts);
      return {
        ok: true,
        parts: parts.map((pages) => {
          // 同じページを指すしおりが複数あるときは最初のものを使う
          const t = bm.find((b) => b.at === pages[0]);
          return { pages, label: label(pages), title: t?.title };
        }),
      };
    }
    case 'cut': {
      const cuts = (o.cuts ?? []).map((c) => c + 1);
      const parts = consecutive(total, cuts);
      if (parts.length < 2) return { ok: false, error: 'ページ一覧の「ここで区切る」で区切る位置を選んでください' };
      return { ok: true, parts: parts.map((pages) => ({ pages, label: label(pages) })) };
    }
  }
}
