/**
 * キーワード検索。ツール・用途別ページ・カテゴリをひとつの索引にして、ブラウザの中だけで探す。
 * 「pdf」「税込」「qr」のような短い語でも、該当するツールと用途別ページへ直接飛べるようにする。
 */
import { CATEGORIES, categoryById } from '../data/categories.ts';
import { TOOLS } from '../data/tools.ts';
import { landingHref, toolHref, type LinkCtx } from './links.ts';

export type EntryKind = 'tool' | 'landing' | 'category';

export type SearchEntry = {
  kind: EntryKind;
  key: string;
  title: string;
  /** 補足（どのツールのページか、など） */
  sub: string;
  href: string;
  soon: boolean;
  fields: { text: string; w: number }[];
};

const KATA = /[ァ-ヶ]/g;

/** 比較用に正規化する: 全角英数→半角、大文字→小文字、カタカナ→ひらがな、空白と区切り記号を取る */
export function normalize(s: string): string {
  return s
    .normalize('NFKC')
    .toLowerCase()
    .replace(KATA, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60))
    .replace(/[\s・･、，,。．.（）()「」『』［］[\]｜|/\\:：!！?？'"‘’“”〜~_\-‐−]/g, '');
}

/** 入力を語に分ける（空白区切りで AND） */
export const terms = (q: string) => q.split(/[\s　]+/).map(normalize).filter(Boolean);

export function buildIndex(ctx: LinkCtx): SearchEntry[] {
  const out: SearchEntry[] = [];
  const f = (text: string, w: number) => ({ text: normalize(text), w });
  for (const t of TOOLS) {
    const cats = t.categories.map((c) => categoryById(c).name);
    const soon = t.status !== 'live';
    out.push({
      kind: 'tool',
      key: t.id,
      title: `${t.name}`,
      sub: t.label,
      href: toolHref(t, ctx),
      soon,
      fields: [f(t.name, 3), f(t.kana, 3), f(t.label, 3), f(t.id, 2), ...t.keywords.map((k) => f(k, 2)), f(t.description, 1), ...cats.map((c) => f(c, 1))],
    });
    for (const l of t.landings) {
      out.push({
        kind: 'landing',
        key: `${t.id}/${l.path}`,
        title: l.name,
        sub: `${t.name}（${t.label}）`,
        href: landingHref(t, l.path, ctx),
        soon,
        fields: [f(l.name, 3), ...l.keywords.map((k) => f(k, 2)), f(t.name, 1), f(t.label, 1), ...t.keywords.map((k) => f(k, 1))],
      });
    }
  }
  for (const c of CATEGORIES) {
    out.push({
      kind: 'category',
      key: `cat:${c.id}`,
      title: `${c.name}のツール一覧`,
      sub: c.short,
      href: `${ctx.base}${c.path}`,
      soon: false,
      fields: [f(c.name, 3), ...c.keywords.map((k) => f(k, 2)), f(c.short, 1)],
    });
  }
  return out;
}

function termScore(e: SearchEntry, term: string): number {
  let best = 0;
  for (const { text, w } of e.fields) {
    if (!text) continue;
    let s = 0;
    if (text === term) s = 10;
    else if (text.startsWith(term)) s = 6;
    else if (text.includes(term)) s = 3;
    else if (term.length >= 3 && term.includes(text) && text.length >= 2) s = 2; // 「税込価格」→「税込」のような長めの入力
    best = Math.max(best, s * w);
  }
  return best;
}

export type Hit = SearchEntry & { score: number };

const KIND_ORDER: Record<EntryKind, number> = { tool: 0, landing: 1, category: 2 };

export function search(index: SearchEntry[], q: string, limit = 12): Hit[] {
  const ts = terms(q);
  if (!ts.length) return [];
  const hits: Hit[] = [];
  index.forEach((e) => {
    let total = 0;
    for (const t of ts) {
      const s = termScore(e, t);
      if (!s) return;
      total += s;
    }
    // 「pdf 結合」→「PDF 結合」のように、語をつなげた形がページ名などと一致するものを上に
    if (ts.length > 1) {
      const whole = ts.join('');
      for (const { text, w } of e.fields) if (text === whole || text.startsWith(whole)) total += (text === whole ? 10 : 6) * w * 2;
    }
    if (e.soon) total -= 1;
    hits.push({ ...e, score: total });
  });
  return hits
    .map((h, i) => ({ h, i }))
    .sort((a, b) => b.h.score - a.h.score || KIND_ORDER[a.h.kind] - KIND_ORDER[b.h.kind] || a.i - b.i)
    .slice(0, limit)
    .map(({ h }) => h);
}
