import type { FunctionComponent } from 'preact';
import type { ToolId } from '../meta.ts';
import { parseRat, parseYen, rat, type Rat, type Rounding } from '../lib/num.ts';

export type Params = Record<string, string>;

export type ToolProps = {
  p: Params;
  set: (patch: Params) => void;
  base: string;
};

export type ToolDef = {
  id: ToolId;
  /** URL に条件が無いときの初期値（ランディングページの init で上書き） */
  defaults: () => Params;
  View: FunctionComponent<ToolProps>;
};

/** 金額（整数円）。空・読めないときは def */
export const yenOf = (v: string | undefined, def = 0) => parseYen(v) ?? def;
/** 率など（有理数）。空・読めないときは def */
export const ratOf = (v: string | undefined, def: Rat = rat(0n)) => parseRat(v) ?? def;
/** 整数 */
export const intOf = (v: string | undefined, def = 0, min = -Infinity, max = Infinity) => {
  const n = parseYen(v);
  return Math.min(max, Math.max(min, n ?? def));
};
export const roundingOf = (v: string | undefined): Rounding => (v === 'round' || v === 'ceil' ? v : 'floor');
export const ROUNDING_OPTIONS: Array<{ value: Rounding; label: string }> = [
  { value: 'floor', label: '切り捨て' },
  { value: 'round', label: '四捨五入' },
  { value: 'ceil', label: '切り上げ' },
];
export const isEmpty = (v: string | undefined) => v === undefined || v.trim() === '';
