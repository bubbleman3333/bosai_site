/** 換算表（範囲と刻みを指定して一覧）。値は厳密に計算し、表示のときだけ丸める */
import { readInput } from './format.ts';
import { type Q, add, cmp, isZero, sub } from './rational.ts';
import { type Unit, convert } from './units.ts';

export const TABLE_MAX_ROWS = 500;

export type TableResult =
  | { ok: true; rows: { x: Q; y: Q | null }[] }
  | { ok: false; reason: 'input' | 'step' | 'too-many'; field?: 'start' | 'end' | 'step'; count?: number };

export function buildTable(from: Unit, to: Unit, startRaw: string, endRaw: string, stepRaw: string): TableResult {
  const a = readInput(startRaw);
  if (!a.ok) return { ok: false, reason: 'input', field: 'start' };
  const b = readInput(endRaw);
  if (!b.ok) return { ok: false, reason: 'input', field: 'end' };
  const st = readInput(stepRaw);
  if (!st.ok) return { ok: false, reason: 'input', field: 'step' };
  if (isZero(st.value) || st.value.n < 0n) return { ok: false, reason: 'step', field: 'step' };
  const down = cmp(a.value, b.value) > 0;
  // 行数を先に数える（BigInt のまま）
  const span = down ? sub(a.value, b.value) : sub(b.value, a.value);
  const count = Number((span.n * st.value.d) / (span.d * st.value.n)) + 1;
  if (count > TABLE_MAX_ROWS) return { ok: false, reason: 'too-many', count };
  const rows: { x: Q; y: Q | null }[] = [];
  let x = a.value;
  for (let i = 0; i < count; i++) {
    let y: Q | null;
    try {
      y = convert(x, from, to);
    } catch {
      y = null; // L/100km の 0 など
    }
    rows.push({ x, y });
    x = down ? sub(x, st.value) : add(x, st.value);
  }
  return { ok: true, rows };
}
