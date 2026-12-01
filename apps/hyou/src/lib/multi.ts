/** 複数の表: 縦に結合・キーで横に結合（VLOOKUP と同じ）・差分 */
import { normalizeCell } from './text.ts';
import { colIndex, uniqueHeaders, type Table } from './table.ts';

export type Named = { name: string; table: Table };

/**
 * 縦に結合。byName: 見出しの名前で列を合わせる（無い列は空欄、新しい列は右に足す）。
 * byPosition: 1 つ目の見出しを使って位置で重ねる。source: 元のファイル名の列を先頭に足す
 */
export function concatTables(list: Named[], opt: { mode?: 'byName' | 'byPosition'; source?: boolean } = {}): Table {
  if (!list.length) return { headers: [], rows: [] };
  const mode = opt.mode ?? 'byName';
  let headers: string[];
  const rows: string[][] = [];
  if (mode === 'byPosition') {
    const width = Math.max(...list.map((x) => x.table.headers.length));
    headers = uniqueHeaders(Array.from({ length: width }, (_, i) => list[0].table.headers[i] ?? ''));
    for (const x of list) for (const r of x.table.rows) rows.push([...(opt.source ? [x.name] : []), ...headers.map((_, i) => r[i] ?? '')]);
  } else {
    headers = [];
    const key = (h: string) => normalizeCell(h, ['trim', 'alnumHalf', 'spaceHalf', 'lower']);
    const keys: string[] = [];
    for (const x of list)
      for (const h of x.table.headers)
        if (!keys.includes(key(h))) {
          keys.push(key(h));
          headers.push(h);
        }
    for (const x of list) {
      const map = keys.map((k) => x.table.headers.findIndex((h) => key(h) === k));
      for (const r of x.table.rows) rows.push([...(opt.source ? [x.name] : []), ...map.map((i) => (i >= 0 ? (r[i] ?? '') : ''))]);
    }
  }
  return { headers: opt.source ? uniqueHeaders(['元のファイル', ...headers]) : headers, rows };
}

export type JoinHow = 'left' | 'inner' | 'outer';
export type JoinOptions = { leftKey: string; rightKey: string; how?: JoinHow; loose?: boolean; cols?: string[] };
export type JoinResult = { table: Table; matched: number; unmatched: number; dupKeys: number };

const keyNorm = (s: string, loose: boolean) => (loose ? normalizeCell(s, ['trim', 'alnumHalf', 'kanaFull', 'spaceHalf', 'removeSpaces', 'lower', 'hyphen']) : s.trim());

/**
 * キーの列で横に結合（左の表の各行に、右の表でキーが同じ行の列を足す）。
 * 右の表にキーが重なる行があるときは最初の行を使う（VLOOKUP と同じ）
 */
export function joinTables(left: Table, right: Table, opt: JoinOptions): JoinResult {
  const li = colIndex(left, opt.leftKey);
  const ri = colIndex(right, opt.rightKey);
  if (li < 0) throw new Error(`左の表に列「${opt.leftKey}」がありません`);
  if (ri < 0) throw new Error(`右の表に列「${opt.rightKey}」がありません`);
  const loose = opt.loose ?? true;
  const how = opt.how ?? 'left';
  const takeCols = (opt.cols && opt.cols.length ? opt.cols.map((c) => colIndex(right, c)) : right.headers.map((_, i) => i)).filter((i) => i >= 0 && i !== ri);
  const map = new Map<string, number>();
  let dupKeys = 0;
  right.rows.forEach((r, i) => {
    const k = keyNorm(r[ri] ?? '', loose);
    if (k === '') return;
    if (map.has(k)) dupKeys++;
    else map.set(k, i);
  });
  const rightNames = takeCols.map((i) => (left.headers.includes(right.headers[i]) ? `${right.headers[i]}（右）` : right.headers[i]));
  const headers = uniqueHeaders([...left.headers, ...rightNames]);
  const rows: string[][] = [];
  const used = new Set<number>();
  let matched = 0;
  let unmatched = 0;
  for (const r of left.rows) {
    const k = keyNorm(r[li] ?? '', loose);
    const hit = k === '' ? undefined : map.get(k);
    if (hit === undefined) {
      unmatched++;
      if (how === 'inner') continue;
      rows.push([...left.headers.map((_, i) => r[i] ?? ''), ...takeCols.map(() => '')]);
    } else {
      matched++;
      used.add(hit);
      rows.push([...left.headers.map((_, i) => r[i] ?? ''), ...takeCols.map((i) => right.rows[hit][i] ?? '')]);
    }
  }
  if (how === 'outer') {
    right.rows.forEach((r, i) => {
      if (used.has(i)) return;
      const k = keyNorm(r[ri] ?? '', loose);
      if (k !== '' && map.get(k) !== i) return;
      const row = left.headers.map((_, c) => (c === li ? (r[ri] ?? '') : ''));
      rows.push([...row, ...takeCols.map((c) => r[c] ?? '')]);
    });
  }
  return { table: { headers, rows }, matched, unmatched, dupKeys };
}

export type DiffStatus = '追加' | '削除' | '変更' | '同じ';
export type DiffResult = { table: Table; added: number; removed: number; changed: number; same: number };

/**
 * 2 つの表の違い。key があればその列で行を対応づけ、無ければ行の中身そのものを比べる。
 * 結果の表は先頭に「差分」の列。変更のセルは「旧 → 新」
 */
export function diffTables(a: Table, b: Table, opt: { key?: string; showSame?: boolean; loose?: boolean } = {}): DiffResult {
  const headers = [...a.headers];
  for (const h of b.headers) if (!headers.includes(h)) headers.push(h);
  const ai = headers.map((h) => a.headers.indexOf(h));
  const bi = headers.map((h) => b.headers.indexOf(h));
  const rowA = (r: string[]) => ai.map((i) => (i >= 0 ? (r[i] ?? '') : ''));
  const rowB = (r: string[]) => bi.map((i) => (i >= 0 ? (r[i] ?? '') : ''));
  const norm = (s: string) => (opt.loose ? keyNorm(s, true) : s);
  const rows: string[][] = [];
  let added = 0;
  let removed = 0;
  let changed = 0;
  let same = 0;
  const changedCols = new Set<string>();
  if (opt.key) {
    const ka = colIndex(a, opt.key);
    const kb = colIndex(b, opt.key);
    if (ka < 0 || kb < 0) throw new Error(`キーの列「${opt.key}」が両方の表にありません`);
    const mapB = new Map<string, string[]>();
    for (const r of b.rows) {
      const k = keyNorm(r[kb] ?? '', !!opt.loose);
      if (!mapB.has(k)) mapB.set(k, r);
    }
    const seen = new Set<string>();
    for (const r of a.rows) {
      const k = keyNorm(r[ka] ?? '', !!opt.loose);
      const other = mapB.get(k);
      seen.add(k);
      if (!other) {
        removed++;
        rows.push(['削除', '', ...rowA(r)]);
        continue;
      }
      const va = rowA(r);
      const vb = rowB(other);
      const diffs = headers.filter((_, i) => norm(va[i]) !== norm(vb[i]));
      if (diffs.length) {
        changed++;
        diffs.forEach((d) => changedCols.add(d));
        rows.push(['変更', diffs.join('、'), ...va.map((v, i) => (norm(v) !== norm(vb[i]) ? `${v} → ${vb[i]}` : v))]);
      } else {
        same++;
        if (opt.showSame) rows.push(['同じ', '', ...va]);
      }
    }
    for (const r of b.rows) {
      const k = keyNorm(r[kb] ?? '', !!opt.loose);
      if (seen.has(k)) continue;
      seen.add(k);
      added++;
      rows.push(['追加', '', ...rowB(r)]);
    }
  } else {
    // 行の中身で比べる（同じ行が何回あるかも数える）
    const sig = (v: string[]) => v.map(norm).join('\u0001');
    const countB = new Map<string, number>();
    for (const r of b.rows) {
      const s = sig(rowB(r));
      countB.set(s, (countB.get(s) ?? 0) + 1);
    }
    for (const r of a.rows) {
      const v = rowA(r);
      const s = sig(v);
      const left = countB.get(s) ?? 0;
      if (left > 0) {
        countB.set(s, left - 1);
        same++;
        if (opt.showSame) rows.push(['同じ', '', ...v]);
      } else {
        removed++;
        rows.push(['削除', '', ...v]);
      }
    }
    for (const r of b.rows) {
      const v = rowB(r);
      const s = sig(v);
      const n = countB.get(s) ?? 0;
      if (n > 0) {
        countB.set(s, n - 1);
        added++;
        rows.push(['追加', '', ...v]);
      }
    }
  }
  return { table: { headers: uniqueHeaders(['差分', '変わった列', ...headers]), rows }, added, removed, changed, same };
}
