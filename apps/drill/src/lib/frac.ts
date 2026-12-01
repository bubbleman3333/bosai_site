/** 分数（整数の組で正確に計算する。小数の誤差なし） */
export type Frac = { n: number; d: number };

export const gcd = (a: number, b: number): number => {
  a = Math.abs(a);
  b = Math.abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
};
export const lcm = (a: number, b: number) => (a / gcd(a, b)) * b;

export function frac(n: number, d: number): Frac {
  if (d === 0) throw new Error('分母が 0 です');
  if (d < 0) return { n: -n, d: -d };
  return { n, d };
}
export function reduce(f: Frac): Frac {
  const g = gcd(f.n, f.d) || 1;
  return frac(f.n / g, f.d / g);
}
export const isReduced = (f: Frac) => gcd(f.n, f.d) === 1;
export const add = (a: Frac, b: Frac) => reduce(frac(a.n * b.d + b.n * a.d, a.d * b.d));
export const sub = (a: Frac, b: Frac) => reduce(frac(a.n * b.d - b.n * a.d, a.d * b.d));
export const mul = (a: Frac, b: Frac) => reduce(frac(a.n * b.n, a.d * b.d));
export const div = (a: Frac, b: Frac) => reduce(frac(a.n * b.d, a.d * b.n));
export const eq = (a: Frac, b: Frac) => a.n * b.d === b.n * a.d;
export const cmp = (a: Frac, b: Frac) => Math.sign(a.n * b.d - b.n * a.d);

/** 通分（2 つの分数を最小公倍数の分母にそろえる） */
export function commonDenominator(a: Frac, b: Frac): [Frac, Frac] {
  const d = lcm(a.d, b.d);
  return [frac(a.n * (d / a.d), d), frac(b.n * (d / b.d), d)];
}

/** 帯分数に分ける（w と 真分数 n/d）。負の数は扱わない */
export function toMixed(f: Frac): { w: number; n: number; d: number } {
  const w = Math.floor(f.n / f.d);
  return { w, n: f.n - w * f.d, d: f.d };
}

/** 表示用の文字列（約分済みを前提）: 整数 / 「3/4」/ 帯分数は「1と2/3」 */
export function formatFrac(f: Frac, mixed = false): string {
  if (f.d === 1) return String(f.n);
  if (mixed && f.n > f.d) {
    const m = toMixed(f);
    return m.n === 0 ? String(m.w) : `${m.w}と${m.n}/${m.d}`;
  }
  return `${f.n}/${f.d}`;
}

/**
 * 入力の読み取り: 「3/4」「1と2/3」「1 2/3」「2」。読めなければ null。
 * 全角数字・全角スラッシュも受け付ける。
 */
export function parseFrac(raw: string): Frac | null {
  const s = toHalf(raw).replace(/\s+/g, ' ').trim();
  let m = s.match(/^(\d+)(?:と| )(\d+)\/(\d+)$/);
  if (m) {
    const d = +m[3];
    if (!d) return null;
    return frac(+m[1] * d + +m[2], d);
  }
  m = s.match(/^(-?\d+)\/(\d+)$/);
  if (m) return +m[2] ? frac(+m[1], +m[2]) : null;
  m = s.match(/^-?\d+$/);
  if (m) return frac(+s, 1);
  return null;
}

/** 全角の数字・記号を半角に */
export function toHalf(s: string): string {
  return s
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[／]/g, '/')
    .replace(/[．。]/g, '.')
    .replace(/[－ー−]/g, '-')
    .replace(/[　]/g, ' ')
    .replace(/[，、,]/g, '');
}
