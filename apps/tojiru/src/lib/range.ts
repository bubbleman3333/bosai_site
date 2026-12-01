/**
 * ページ範囲の文字列（「1-3,5」「8-」「-4」「全部」など）と、ページ番号の配列を相互に変換する。
 * 入力は 1 始まり、戻り値は 0 始まりのインデックス。
 */
export type RangeResult = { ok: true; pages: number[] } | { ok: false; error: string };

/** 全角数字・全角記号・各種ハイフンを半角に寄せる */
export function normalizeRangeText(s: string): string {
  return s
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[，、､;；\n]/g, ',')
    .replace(/[‐‑‒–—―−－ー〜～~]/g, '-')
    .replace(/[\s　]+/g, '')
    .replace(/,+/g, ',')
    .replace(/^,|,$/g, '');
}

/** 1 つの項目（「3」「1-3」「8-」「-4」「5-2」）を 0 始まりの配列にする。逆順（5-2）は降順で返す */
function parseItem(item: string, total: number): number[] | string {
  const m = /^(\d*)-(\d*)$/.exec(item);
  if (m) {
    if (m[1] === '' && m[2] === '') return `「${item}」はページ範囲として読めません`;
    const a = m[1] === '' ? 1 : Number(m[1]);
    const b = m[2] === '' ? total : Number(m[2]);
    if (a < 1 || b < 1) return 'ページ番号は 1 から始まります';
    if (a > total || b > total) return `ページは ${total} までです（「${item}」）`;
    const out: number[] = [];
    if (a <= b) for (let i = a; i <= b; i++) out.push(i - 1);
    else for (let i = a; i >= b; i--) out.push(i - 1);
    return out;
  }
  if (/^\d+$/.test(item)) {
    const n = Number(item);
    if (n < 1) return 'ページ番号は 1 から始まります';
    if (n > total) return `ページは ${total} までです（「${item}」）`;
    return [n - 1];
  }
  return `「${item}」はページ範囲として読めません`;
}

/**
 * 「1-3,5」→ [0,1,2,4]。書いた順を保つ（並べ替えにも使えるように）。
 * unique=true なら 2 回目以降の重複を取りのぞく。
 */
export function parseRange(text: string, total: number, opts: { unique?: boolean } = {}): RangeResult {
  const s = normalizeRangeText(text);
  if (s === '' || /^(all|全部|すべて|全て)$/i.test(s)) return { ok: true, pages: Array.from({ length: total }, (_, i) => i) };
  if (total < 1) return { ok: false, error: 'ページがありません' };
  const pages: number[] = [];
  for (const item of s.split(',')) {
    const r = parseItem(item, total);
    if (typeof r === 'string') return { ok: false, error: r };
    pages.push(...r);
  }
  if (opts.unique) {
    const seen = new Set<number>();
    return { ok: true, pages: pages.filter((p) => (seen.has(p) ? false : (seen.add(p), true))) };
  }
  return { ok: true, pages };
}

/** 「1-3,4-6,8」を項目ごとのグループ（分割用）にする */
export function parseRangeGroups(text: string, total: number): { ok: true; groups: number[][]; labels: string[] } | { ok: false; error: string } {
  const s = normalizeRangeText(text);
  if (s === '') return { ok: false, error: '範囲を入力してください（例: 1-3,4-6,7-）' };
  const groups: number[][] = [];
  const labels: string[] = [];
  for (const item of s.split(',')) {
    const r = parseItem(item, total);
    if (typeof r === 'string') return { ok: false, error: r };
    groups.push(r);
    labels.push(formatRange(r));
  }
  return { ok: true, groups, labels };
}

/** [0,1,2,4] → 「1-3,5」（並び順のまま、連続する昇順の部分だけまとめる） */
export function formatRange(pages: number[]): string {
  const parts: string[] = [];
  let i = 0;
  while (i < pages.length) {
    let j = i;
    while (j + 1 < pages.length && pages[j + 1] === pages[j] + 1) j++;
    parts.push(j > i ? `${pages[i] + 1}-${pages[j] + 1}` : `${pages[i] + 1}`);
    i = j + 1;
  }
  return parts.join(',');
}
