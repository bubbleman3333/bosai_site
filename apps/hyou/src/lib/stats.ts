/** 集計: 列ごとの件数・合計・平均など、と簡易ピボット */
import { colIndex, fmtNum, toNumber, type Table } from './table.ts';

export type ColStat = {
  name: string;
  filled: number;
  empty: number;
  unique: number;
  numeric: number;
  sum: number | null;
  avg: number | null;
  min: number | null;
  max: number | null;
  top: [string, number][];
};

export function columnStats(t: Table, topN = 3): ColStat[] {
  return t.headers.map((name, i) => {
    const counts = new Map<string, number>();
    let filled = 0;
    let numeric = 0;
    let sum = 0;
    let min = Infinity;
    let max = -Infinity;
    for (const r of t.rows) {
      const v = (r[i] ?? '').trim();
      if (v === '') continue;
      filled++;
      counts.set(v, (counts.get(v) ?? 0) + 1);
      const n = toNumber(v);
      if (n !== null) {
        numeric++;
        sum += n;
        if (n < min) min = n;
        if (n > max) max = n;
      }
    }
    const isNum = numeric > 0 && numeric >= filled * 0.8;
    const top = [...counts.entries()].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ja')).slice(0, topN);
    return {
      name,
      filled,
      empty: t.rows.length - filled,
      unique: counts.size,
      numeric,
      sum: isNum ? sum : null,
      avg: isNum ? sum / numeric : null,
      min: isNum ? min : null,
      max: isNum ? max : null,
      top,
    };
  });
}

export type Agg = 'count' | 'sum' | 'avg' | 'min' | 'max' | 'countUnique';
export const AGG_LABEL: Record<Agg, string> = { count: '件数', sum: '合計', avg: '平均', min: '最小', max: '最大', countUnique: '種類の数' };

export type PivotOptions = { row: string; col?: string; value?: string; agg: Agg; total?: boolean };

/** 行（と列）で分けて集計した表。value が無いときは件数 */
export function pivot(t: Table, opt: PivotOptions): Table {
  const ri = colIndex(t, opt.row);
  if (ri < 0) throw new Error(`列「${opt.row}」がありません`);
  const ci = opt.col ? colIndex(t, opt.col) : -1;
  if (opt.col && ci < 0) throw new Error(`列「${opt.col}」がありません`);
  const vi = opt.value ? colIndex(t, opt.value) : -1;
  if (opt.value && vi < 0) throw new Error(`列「${opt.value}」がありません`);
  const agg: Agg = vi < 0 ? 'count' : opt.agg;
  const collator = new Intl.Collator('ja', { numeric: true });
  const rowKeys: string[] = [];
  const colKeys: string[] = [];
  const cells = new Map<string, string[]>();
  const label = (v: string) => (v.trim() === '' ? '（空欄）' : v.trim());
  for (const r of t.rows) {
    const rk = label(r[ri] ?? '');
    const ck = ci >= 0 ? label(r[ci] ?? '') : '';
    if (!rowKeys.includes(rk)) rowKeys.push(rk);
    if (ci >= 0 && !colKeys.includes(ck)) colKeys.push(ck);
    const k = `${rk}\u0001${ck}`;
    if (!cells.has(k)) cells.set(k, []);
    cells.get(k)!.push(vi >= 0 ? (r[vi] ?? '') : '');
  }
  rowKeys.sort(collator.compare);
  colKeys.sort(collator.compare);
  const calc = (vals: string[]): string => {
    if (!vals.length) return '';
    if (agg === 'count') return String(vi >= 0 ? vals.filter((v) => v.trim() !== '').length : vals.length);
    if (agg === 'countUnique') return String(new Set(vals.filter((v) => v.trim() !== '')).size);
    const nums = vals.map(toNumber).filter((n): n is number => n !== null);
    if (!nums.length) return '';
    if (agg === 'sum') return fmtNum(nums.reduce((a, b) => a + b, 0));
    if (agg === 'avg') return fmtNum(nums.reduce((a, b) => a + b, 0) / nums.length);
    if (agg === 'min') return fmtNum(nums.reduce((a, b) => (b < a ? b : a)));
    return fmtNum(nums.reduce((a, b) => (b > a ? b : a)));
  };
  const valueName = vi >= 0 ? `${t.headers[vi]}の${AGG_LABEL[agg]}` : '件数';
  const cols = ci >= 0 ? colKeys : [valueName];
  const total = opt.total ?? true;
  const headers = [t.headers[ri], ...cols, ...(total && ci >= 0 ? ['合計'] : [])];
  const rows = rowKeys.map((rk) => {
    const vals = (ci >= 0 ? colKeys : ['']).map((ck) => calc(cells.get(`${rk}\u0001${ck}`) ?? []));
    const all = (ci >= 0 ? colKeys : ['']).flatMap((ck) => cells.get(`${rk}\u0001${ck}`) ?? []);
    return [rk, ...vals, ...(total && ci >= 0 ? [calc(all)] : [])];
  });
  if (total) {
    const allVals = [...cells.values()].flat();
    const colTotals = (ci >= 0 ? colKeys : ['']).map((ck) => calc(rowKeys.flatMap((rk) => cells.get(`${rk}\u0001${ck}`) ?? [])));
    rows.push(['合計', ...colTotals, ...(ci >= 0 ? [calc(allVals)] : [])]);
  }
  return { headers: headers.map((h, i) => (i > 0 && headers.indexOf(h) !== i ? `${h} (${i})` : h)), rows };
}
