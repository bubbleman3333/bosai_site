/**
 * 誤差の出ない計算のための有理数（分子・分母とも BigInt）。
 * 換算の定義値（1 in = 0.0254 m、1 坪 = 400/121 m² など）をすべて分数で持ち、
 * 掛け算・割り算・足し算だけで換算するので、往復しても元の値に完全に戻る。
 * 丸めるのは画面に出すときだけ（format.ts）。
 */
export type Q = { readonly n: bigint; readonly d: bigint };

const abs = (x: bigint) => (x < 0n ? -x : x);
function gcd(a: bigint, b: bigint): bigint {
  a = abs(a);
  b = abs(b);
  while (b) [a, b] = [b, a % b];
  return a;
}

export function q(n: bigint | number | string, d: bigint | number = 1n): Q {
  if (typeof n === 'string') {
    const p = parseDecimal(n);
    if (!p) throw new Error(`bad number: ${n}`);
    return div(p, q(d));
  }
  const nn = typeof n === 'number' ? numToBig(n) : n;
  const dd = typeof d === 'number' ? numToBig(d) : d;
  if (dd === 0n) throw new RangeError('division by zero');
  const g = gcd(nn, dd) || 1n;
  const s = dd < 0n ? -1n : 1n;
  return { n: (s * nn) / g, d: (s * dd) / g };
}

function numToBig(x: number): bigint {
  if (!Number.isInteger(x)) throw new Error(`integer expected: ${x}`);
  return BigInt(x);
}

export const ZERO = q(0n);
export const ONE = q(1n);

export const add = (a: Q, b: Q) => q(a.n * b.d + b.n * a.d, a.d * b.d);
export const sub = (a: Q, b: Q) => q(a.n * b.d - b.n * a.d, a.d * b.d);
export const mul = (a: Q, b: Q) => q(a.n * b.n, a.d * b.d);
export const div = (a: Q, b: Q) => {
  if (b.n === 0n) throw new RangeError('division by zero');
  return q(a.n * b.d, a.d * b.n);
};
export const neg = (a: Q) => q(-a.n, a.d);
export const eq = (a: Q, b: Q) => a.n === b.n && a.d === b.d;
export const cmp = (a: Q, b: Q) => {
  const x = a.n * b.d - b.n * a.d;
  return x < 0n ? -1 : x > 0n ? 1 : 0;
};
export const isZero = (a: Q) => a.n === 0n;
export const toNumber = (a: Q) => {
  // 大きな値でも精度を落としすぎないよう、桁を合わせてから割る
  const s = 1n << 64n;
  if (abs(a.n) < s && a.d < s) return Number(a.n) / Number(a.d);
  return Number(toDecimalString(a, 20)) || 0;
};
export const fromInt = (x: number) => q(BigInt(Math.trunc(x)));

/**
 * 10 進の文字列（例: "-12.5", "1e3", ".5", "1,234.5"）を分数にする。数として読めなければ null。
 * 全角数字・全角記号・カンマ・空白は readInput 側で整える。ここでは半角のみ。
 */
export function parseDecimal(raw: string): Q | null {
  const s = raw.trim();
  const m = /^([+-]?)(\d*)(?:\.(\d*))?(?:[eE]([+-]?\d+))?$/.exec(s);
  if (!m) return null;
  const [, sign, ip, fp = '', ex] = m;
  if (!ip && !fp) return null;
  let n = BigInt((ip || '0') + fp);
  let d = 10n ** BigInt(fp.length);
  if (ex) {
    const e = Number(ex);
    if (Math.abs(e) > 400) return null;
    if (e >= 0) n *= 10n ** BigInt(e);
    else d *= 10n ** BigInt(-e);
  }
  return q(sign === '-' ? -n : n, d);
}

/** 分母が 2 と 5 だけでできていれば、有限の小数で書ける（厳密な値として出せる） */
export function terminatingDigits(a: Q): number | null {
  let d = a.d;
  let twos = 0;
  let fives = 0;
  while (d % 2n === 0n) {
    d /= 2n;
    twos++;
  }
  while (d % 5n === 0n) {
    d /= 5n;
    fives++;
  }
  return d === 1n ? Math.max(twos, fives) : null;
}

export type RoundMode = 'half-up' | 'floor' | 'ceil' | 'trunc';

/** 小数点以下 places 桁に丸めた 10 進の文字列（四捨五入は 0 から遠い方へ） */
export function toDecimalString(a: Q, places: number, mode: RoundMode = 'half-up'): string {
  const p = 10n ** BigInt(Math.max(0, places));
  const neg = a.n < 0n;
  const num = abs(a.n) * p;
  let i = num / a.d;
  const r = num % a.d;
  if (r !== 0n) {
    if (mode === 'half-up' && r * 2n >= a.d) i += 1n;
    else if (mode === 'ceil' && !neg) i += 1n;
    else if (mode === 'floor' && neg) i += 1n;
  }
  let s = i.toString();
  if (places > 0) {
    s = s.padStart(places + 1, '0');
    s = `${s.slice(0, -places)}.${s.slice(-places)}`;
  }
  return (neg && /[1-9]/.test(s) ? '-' : '') + s;
}

/** 10 の何乗の桁か（|a| の最上位の桁。0 なら 0） */
export function magnitude(a: Q): number {
  if (a.n === 0n) return 0;
  const x = abs(a.n);
  // 桁数の差から見当をつけて、1 つずれを直す
  let e = x.toString().length - a.d.toString().length;
  const ge = (k: number) => (k >= 0 ? x >= a.d * 10n ** BigInt(k) : x * 10n ** BigInt(-k) >= a.d);
  while (!ge(e)) e--;
  while (ge(e + 1)) e++;
  return e;
}

/** 整数部分（0 に向かって切り捨て） */
export const trunc = (a: Q) => a.n / a.d;
