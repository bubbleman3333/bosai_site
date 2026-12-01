/**
 * 給油の記録と、満タン法の燃費・月別／年別の集計（純粋な関数だけ）。
 *
 * 満タン法: 満タンにした給油から、次に満タンにした給油までの走行距離 ÷ その間に入れた量の合計。
 * - 途中の継ぎ足し給油（満タンでない）は、次の満タンの区間の量に足す
 * - 最初の満タンより前の給油は、区間の起点がないので燃費に使わない
 * - 「前回の給油を記録し忘れた」印の付いた給油は、区間をそこで切る（満タンなら新しい起点になる）
 * - 走行距離（オドメーター）が前の記録以下のものは、燃費の計算から外して注意を出す
 */

export type Fill = {
  id: string;
  /** YYYY-MM-DD */
  date: string;
  /** オドメーター（km） */
  odo: number;
  /** 給油量（L、EV は kWh）。小数 2 桁 */
  liters: number;
  /** 支払った金額（円） */
  amount: number;
  /** 満タンにしたか */
  full: boolean;
  /** この前の給油を記録し忘れた */
  missed?: boolean;
  memo?: string;
};

export type FillCalc = {
  fill: Fill;
  /** 1 L あたりの単価（円・小数 1 桁） */
  unit: number;
  /** 前の記録からの走行距離 */
  delta: number | null;
  /** この給油で区間が閉じたときの燃費 */
  nenpi: number | null;
  /** 区間の走行距離・量・含まれる継ぎ足し給油の回数 */
  dist?: number;
  used?: number;
  partials?: number;
  /** 注意（走行距離が前以下など） */
  warn?: string;
};

export type Interval = { endId: string; date: string; dist: number; used: number; nenpi: number; partials: number };

/** 記録を走行距離→日付の順に並べる */
export const sortFills = (list: Fill[]) => [...list].sort((a, b) => a.odo - b.odo || a.date.localeCompare(b.date));

export const unitPrice = (f: Fill) => (f.liters > 0 ? Math.round((f.amount / f.liters) * 10) / 10 : 0);

export function analyze(list: Fill[]): { rows: FillCalc[]; intervals: Interval[] } {
  const sorted = sortFills(list);
  const rows: FillCalc[] = [];
  const intervals: Interval[] = [];
  let startOdo: number | null = null;
  let acc = 0;
  let partials = 0;
  let prevOdo: number | null = null;
  for (const f of sorted) {
    const row: FillCalc = { fill: f, unit: unitPrice(f), delta: prevOdo === null ? null : f.odo - prevOdo, nenpi: null };
    if (prevOdo !== null && f.odo <= prevOdo) {
      row.warn = '走行距離が前の記録と同じか少ないため、燃費の計算から外しました';
      row.delta = null;
      rows.push(row);
      continue;
    }
    prevOdo = f.odo;
    if (f.missed) {
      // 記録が抜けているので、ここまでの区間は使わない
      startOdo = null;
      acc = 0;
      partials = 0;
    }
    if (startOdo === null) {
      if (f.full) startOdo = f.odo;
      rows.push(row);
      continue;
    }
    acc += f.liters;
    if (!f.full) {
      partials += 1;
      rows.push(row);
      continue;
    }
    const dist = f.odo - startOdo;
    const used = Math.round(acc * 100) / 100;
    if (used > 0) {
      const nenpi = Math.round((dist / used) * 100) / 100;
      row.nenpi = nenpi;
      row.dist = dist;
      row.used = used;
      row.partials = partials;
      intervals.push({ endId: f.id, date: f.date, dist, used, nenpi, partials });
    }
    startOdo = f.odo;
    acc = 0;
    partials = 0;
    rows.push(row);
  }
  return { rows, intervals };
}

export type Summary = {
  count: number;
  /** 平均燃費（区間の走行距離の合計 ÷ 量の合計） */
  avg: number | null;
  best: number | null;
  worst: number | null;
  latest: number | null;
  /** 記録した金額・量の合計 */
  amount: number;
  liters: number;
  /** 記録の最初と最後の走行距離の差 */
  distance: number;
  /** 1 km あたりの燃料代（最初の記録を除いた金額 ÷ 走行距離） */
  perKm: number | null;
  lastOdo: number | null;
};

export function summarize(list: Fill[]): Summary {
  const { intervals } = analyze(list);
  const sorted = sortFills(list);
  const dist = intervals.reduce((s, x) => s + x.dist, 0);
  const used = intervals.reduce((s, x) => s + x.used, 0);
  const ns = intervals.map((x) => x.nenpi);
  const distance = sorted.length >= 2 ? sorted[sorted.length - 1].odo - sorted[0].odo : 0;
  const after = sorted.slice(1).reduce((s, f) => s + f.amount, 0);
  return {
    count: list.length,
    avg: used > 0 ? Math.round((dist / used) * 100) / 100 : null,
    best: ns.length ? Math.max(...ns) : null,
    worst: ns.length ? Math.min(...ns) : null,
    latest: ns.length ? intervals[intervals.length - 1].nenpi : null,
    amount: list.reduce((s, f) => s + f.amount, 0),
    liters: Math.round(list.reduce((s, f) => s + f.liters, 0) * 100) / 100,
    distance,
    perKm: distance > 0 ? Math.round((after / distance) * 10) / 10 : null,
    lastOdo: sorted.length ? sorted[sorted.length - 1].odo : null,
  };
}

export type Period = { key: string; count: number; amount: number; liters: number; distance: number; nenpi: number | null };

/**
 * 月別（YYYY-MM）・年別（YYYY）の集計。走行距離は前の記録からの差をその給油の月に数える。
 * 燃費はその期間に閉じた満タン区間の合計から。新しい順に並べる。
 */
export function byPeriod(list: Fill[], unit: 'month' | 'year'): Period[] {
  const { rows, intervals } = analyze(list);
  const len = unit === 'month' ? 7 : 4;
  const map = new Map<string, Period & { iDist: number; iUsed: number }>();
  for (const r of rows) {
    const key = r.fill.date.slice(0, len);
    const p = map.get(key) ?? { key, count: 0, amount: 0, liters: 0, distance: 0, nenpi: null, iDist: 0, iUsed: 0 };
    p.count += 1;
    p.amount += r.fill.amount;
    p.liters = Math.round((p.liters + r.fill.liters) * 100) / 100;
    p.distance += r.delta ?? 0;
    map.set(key, p);
  }
  for (const iv of intervals) {
    const p = map.get(iv.date.slice(0, len));
    if (!p) continue;
    p.iDist += iv.dist;
    p.iUsed += iv.used;
  }
  return [...map.values()]
    .map(({ iDist, iUsed, ...p }) => ({ ...p, nenpi: iUsed > 0 ? Math.round((iDist / iUsed) * 100) / 100 : null }))
    .sort((a, b) => b.key.localeCompare(a.key));
}

/** その場で燃費: 走行距離 ÷ 給油量 */
export function quickNenpi(km: number, liters: number): number | null {
  if (!(km > 0) || !(liters > 0)) return null;
  return Math.round((km / liters) * 100) / 100;
}
