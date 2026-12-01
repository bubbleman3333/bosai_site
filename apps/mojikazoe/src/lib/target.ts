/**
 * 目標文字数。「800 字以内」「1,200〜1,600 字」「2,000 字程度（±10%）」の 3 つの書き方。
 */

export type TargetMode = 'max' | 'range' | 'approx';

export type Target = {
  mode: TargetMode;
  /** max: 上限 / approx: 目安 / range: 下限 */
  a: number;
  /** range の上限 */
  b?: number;
};

export type TargetState = 'empty' | 'under' | 'ok' | 'over';

export type TargetEval = {
  state: TargetState;
  min: number;
  max: number;
  /** プログレスバーの割合（0〜1、超過時は 1） */
  progress: number;
  /** 下限のバー上の位置（0〜1） */
  minMark: number;
  message: string;
  label: string;
};

const f = (n: number) => n.toLocaleString('ja-JP');

export function targetRange(t: Target): { min: number; max: number } {
  if (t.mode === 'max') return { min: Math.ceil(t.a * 0.9), max: t.a };
  if (t.mode === 'approx') return { min: Math.ceil(t.a * 0.9), max: Math.floor(t.a * 1.1) };
  const lo = Math.min(t.a, t.b ?? t.a);
  const hi = Math.max(t.a, t.b ?? t.a);
  return { min: lo, max: hi };
}

export function targetLabel(t: Target): string {
  if (t.mode === 'max') return `${f(t.a)} 字以内`;
  if (t.mode === 'approx') return `${f(t.a)} 字程度（±10%）`;
  const { min, max } = targetRange(t);
  return `${f(min)}〜${f(max)} 字`;
}

export function isValidTarget(t: Target): boolean {
  const ok = (n: number | undefined) => typeof n === 'number' && Number.isFinite(n) && n > 0 && n <= 1_000_000;
  return ok(t.a) && (t.mode !== 'range' || ok(t.b));
}

/**
 * 目標に対する状態。「〜字以内」は 9 割以上を目安として、届かないときは under（注意）にする。
 */
export function evaluateTarget(count: number, t: Target): TargetEval {
  const { min, max } = targetRange(t);
  const label = targetLabel(t);
  const progress = max > 0 ? Math.min(count / max, 1) : 0;
  const minMark = max > 0 ? min / max : 0;
  if (count === 0) return { state: 'empty', min, max, progress: 0, minMark, label, message: `目標は ${label}。書き始めましょう。` };
  if (count > max) return { state: 'over', min, max, progress: 1, minMark, label, message: `${f(count - max)} 字オーバーしています（上限 ${f(max)} 字）。` };
  if (count < min) {
    const hint = t.mode === 'max' ? `（9 割の ${f(min)} 字が目安）` : `（下限 ${f(min)} 字）`;
    return { state: 'under', min, max, progress, minMark, label, message: `あと ${f(min - count)} 字で目安に届きます${hint}。` };
  }
  return { state: 'ok', min, max, progress, minMark, label, message: `目標の範囲内です。上限まであと ${f(max - count)} 字。` };
}

/** よく使う目標（ワンタップで設定） */
export const QUICK_TARGETS: Target[] = [
  { mode: 'max', a: 200 },
  { mode: 'max', a: 400 },
  { mode: 'max', a: 800 },
  { mode: 'range', a: 1200, b: 1600 },
  { mode: 'approx', a: 2000 },
  { mode: 'max', a: 4000 },
];
