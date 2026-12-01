/** 筆算のマス: 数字 1 つが 1 マス。小数点は直前の数字のマスの右下に付ける */
export type Cell = { d: string; dot?: boolean };

export function toCells(s: string): Cell[] {
  const out: Cell[] = [];
  for (const ch of s) {
    if (ch === '.') {
      if (!out.length) out.push({ d: '0' });
      out[out.length - 1] = { ...out[out.length - 1], dot: true };
    } else out.push({ d: ch });
  }
  return out;
}

const split = (s: string) => {
  const [i, f = ''] = s.split('.');
  return { i, f };
};

/**
 * 筆算の行をそろえる。たし算・ひき算は小数点の位置をそろえ、かけ算は右にそろえる。
 * 戻り値: 各行のマス（長さ width。足りないところは空のマス）
 */
export function alignRows(rows: string[], mode: 'point' | 'right', width?: number): Cell[][] {
  if (mode === 'right') {
    const cells = rows.map(toCells);
    const w = width ?? Math.max(...cells.map((c) => c.length));
    return cells.map((c) => [...Array.from({ length: w - c.length }, () => ({ d: '' })), ...c]);
  }
  const parts = rows.map(split);
  const iw = Math.max(...parts.map((p) => p.i.length));
  const fw = Math.max(...parts.map((p) => p.f.length));
  const w = Math.max(width ?? 0, iw + fw);
  return parts.map((p) => {
    const ints: Cell[] = p.i.split('').map((d) => ({ d }));
    if (p.f && ints.length) ints[ints.length - 1] = { ...ints[ints.length - 1], dot: true };
    const fr: Cell[] = p.f.split('').map((d) => ({ d }));
    const row = [...ints, ...fr, ...Array.from({ length: fw - fr.length }, () => ({ d: '' }))];
    return [...Array.from({ length: w - row.length }, () => ({ d: '' })), ...row];
  });
}
