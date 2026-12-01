/**
 * お金の計算の土台。浮動小数点の誤差を出さないよう、金額は「円（整数）」、
 * 途中の掛け算・割り算は BigInt の有理数（分子／分母）で行い、最後に端数処理して整数に戻す。
 */

/** 端数処理: 切り捨て（0 に近づける）・四捨五入（0.5 は 0 から遠ざける）・切り上げ（0 から遠ざける） */
export type Rounding = 'floor' | 'round' | 'ceil';
export const ROUNDING_LABEL: Record<Rounding, string> = { floor: '切り捨て', round: '四捨五入', ceil: '切り上げ' };

/** 有理数（d > 0） */
export type Rat = { n: bigint; d: bigint };

const abs = (x: bigint) => (x < 0n ? -x : x);
const gcd = (a: bigint, b: bigint): bigint => {
  a = abs(a);
  b = abs(b);
  while (b) [a, b] = [b, a % b];
  return a || 1n;
};

export function rat(n: bigint | number, d: bigint | number = 1n): Rat {
  let N = typeof n === 'number' ? BigInt(n) : n;
  let D = typeof d === 'number' ? BigInt(d) : d;
  if (D === 0n) throw new RangeError('division by zero');
  if (D < 0n) {
    N = -N;
    D = -D;
  }
  const g = gcd(N, D);
  return { n: N / g, d: D / g };
}

export const add = (a: Rat, b: Rat) => rat(a.n * b.d + b.n * a.d, a.d * b.d);
export const sub = (a: Rat, b: Rat) => rat(a.n * b.d - b.n * a.d, a.d * b.d);
export const mul = (a: Rat, b: Rat) => rat(a.n * b.n, a.d * b.d);
export const div = (a: Rat, b: Rat) => rat(a.n * b.d, a.d * b.n);
export const cmp = (a: Rat, b: Rat) => {
  const x = a.n * b.d - b.n * a.d;
  return x < 0n ? -1 : x > 0n ? 1 : 0;
};
export const isZero = (a: Rat) => a.n === 0n;

/** BigInt の割り算を端数処理つきで（d > 0 でなくてもよい） */
export function divRound(n: bigint, d: bigint, mode: Rounding): bigint {
  if (d === 0n) throw new RangeError('division by zero');
  if (d < 0n) {
    n = -n;
    d = -d;
  }
  const neg = n < 0n;
  const a = neg ? -n : n;
  let q = a / d;
  const r = a % d;
  if (r !== 0n) {
    if (mode === 'ceil') q += 1n;
    else if (mode === 'round' && r * 2n >= d) q += 1n;
  }
  return neg ? -q : q;
}

/** 有理数を整数に（端数処理） */
export const roundRat = (a: Rat, mode: Rounding = 'round'): number => Number(divRound(a.n, a.d, mode));

/** 有理数を「1/scale 単位」の整数に（例: scale=100 で銭） */
export const roundRatTo = (a: Rat, scale: number, mode: Rounding = 'round'): number => Number(divRound(a.n * BigInt(scale), a.d, mode));

/** 整数 × 分子 ÷ 分母 を端数処理（金額 × 税率 など） */
export function mulDiv(x: number, num: bigint | number, den: bigint | number, mode: Rounding): number {
  return Number(divRound(BigInt(x) * BigInt(num), BigInt(den), mode));
}

/** 金額 × 率（有理数）を端数処理して整数円に */
export const applyRate = (x: number, r: Rat, mode: Rounding) => Number(divRound(BigInt(x) * r.n, r.d, mode));

/** 「1.25」「-3」「10」のような 10 進の文字列 → 有理数。数でなければ null */
export function parseDecimal(s: string): Rat | null {
  const t = s.trim();
  const m = /^([+-]?)(\d*)(?:\.(\d*))?$/.exec(t);
  if (!m || (m[2] === '' && (m[3] ?? '') === '')) return null;
  const frac = m[3] ?? '';
  const digits = BigInt((m[2] || '0') + frac);
  const r = rat(digits, 10n ** BigInt(frac.length));
  return m[1] === '-' ? rat(-r.n, r.d) : r;
}

/** 有理数 → 小数の文字列（digits 桁で端数処理、末尾の 0 は消す） */
export function ratToString(a: Rat, digits = 6, mode: Rounding = 'round'): string {
  const scale = 10n ** BigInt(digits);
  const v = divRound(a.n * scale, a.d, mode);
  const neg = v < 0n;
  const s = (neg ? -v : v).toString().padStart(digits + 1, '0');
  const int = s.slice(0, s.length - digits);
  const frac = digits ? s.slice(s.length - digits).replace(/0+$/, '') : '';
  return `${neg ? '-' : ''}${int}${frac ? `.${frac}` : ''}`;
}

/** 有理数 → number（表示やグラフ用。計算には使わない） */
export const ratToNumber = (a: Rat) => Number(ratToString(a, 10));

/** 全角・カンマ・記号のゆれをそろえる */
export function normalizeInput(s: string): string {
  return s
    .normalize('NFKC')
    .replace(/[，,、\s]/g, '')
    .replace(/[×xX＊]/g, '*')
    .replace(/[÷／]/g, '/')
    .replace(/[ー−–—]/g, '-')
    .replace(/円$/, '');
}

const UNIT: Record<string, bigint> = { 千: 1000n, 万: 10_000n, 億: 100_000_000n };

/**
 * 電卓入力を有理数で評価する（「1200+800」「3万5千」「1,980*3」「(1000-200)/3」「12%」）。
 * eval は使わない。読めなければ null。
 */
export function evalExpr(input: string): Rat | null {
  const s = normalizeInput(input);
  if (!s || s.length > 200) return null;
  let i = 0;
  const peek = () => s[i];
  function number(): Rat | null {
    const m = /^\d*\.?\d+|^\d+\.?/.exec(s.slice(i));
    if (!m) return null;
    i += m[0].length;
    let v = parseDecimal(m[0].replace(/\.$/, ''));
    if (!v) return null;
    // 「3万5千」: 単位が続く間は足し合わせる（大きい単位から）
    if (peek() && UNIT[peek()]) {
      let total = rat(0n);
      for (;;) {
        const u = peek() && UNIT[peek()];
        if (!u) break;
        i++;
        total = add(total, mul(v, rat(u)));
        const m2 = /^\d*\.?\d+/.exec(s.slice(i));
        if (!m2) {
          v = rat(0n);
          break;
        }
        i += m2[0].length;
        v = parseDecimal(m2[0])!;
        if (!(peek() && UNIT[peek()])) {
          total = add(total, v);
          v = rat(0n);
          break;
        }
      }
      v = total;
    }
    if (peek() === '%') {
      i++;
      v = div(v, rat(100n));
    }
    return v;
  }
  function factor(): Rat | null {
    const c = peek();
    if (c === '-') {
      i++;
      const f = factor();
      return f && rat(-f.n, f.d);
    }
    if (c === '+') {
      i++;
      return factor();
    }
    if (c === '(') {
      i++;
      const e = expr();
      if (peek() !== ')') return null;
      i++;
      return e;
    }
    return number();
  }
  function term(): Rat | null {
    let a = factor();
    while (a && (peek() === '*' || peek() === '/')) {
      const op = s[i++];
      const b = factor();
      if (!b) return null;
      if (op === '/' && isZero(b)) return null;
      a = op === '*' ? mul(a, b) : div(a, b);
    }
    return a;
  }
  function expr(): Rat | null {
    let a = term();
    while (a && (peek() === '+' || peek() === '-')) {
      const op = s[i++];
      const b = term();
      if (!b) return null;
      a = op === '+' ? add(a, b) : sub(a, b);
    }
    return a;
  }
  const r = expr();
  return r && i === s.length ? r : null;
}

/** 入力が式（演算子を含む）かどうか */
export const isExpression = (input: string) => /[+*/()]|.-/.test(normalizeInput(input)) || /[万千億%]/.test(input.normalize('NFKC'));

/** 金額の入力 → 整数円（四捨五入）。空や読めないときは null */
export function parseYen(input: string | undefined): number | null {
  if (input === undefined || input.trim() === '') return null;
  const r = evalExpr(input);
  if (!r) return null;
  const v = roundRat(r, 'round');
  return Math.abs(v) <= 9e14 ? v : null;
}

/** 率などの入力 → 有理数（式もそのまま） */
export function parseRat(input: string | undefined): Rat | null {
  if (input === undefined || input.trim() === '') return null;
  return evalExpr(input);
}

/** 3 桁区切り（整数） */
export const comma = (n: number | bigint) => (typeof n === 'bigint' ? n : BigInt(Math.trunc(n))).toLocaleString('en-US');

/** 「1,234円」 */
export const yen = (n: number) => `${comma(n)}円`;

/** 符号つき（+1,234円 / −1,234円） */
export const signedYen = (n: number) => (n > 0 ? `+${yen(n)}` : n < 0 ? `−${yen(-n)}` : yen(0));

/** 小数の表示（有理数 → 3 桁区切り + 小数 digits 桁まで） */
export function fmtRat(a: Rat, digits = 2, mode: Rounding = 'round'): string {
  const s = ratToString(a, digits, mode);
  const neg = s.startsWith('-');
  const [i, f] = (neg ? s.slice(1) : s).split('.');
  const out = BigInt(i).toLocaleString('en-US') + (f ? `.${f}` : '');
  return neg ? `−${out}` : out;
}

/** 「1億2,345万6,789円」の読みやすい表記（1 万円以上のとき） */
export function yenJa(n: number): string {
  if (Math.abs(n) < 10_000) return yen(n);
  const neg = n < 0;
  let v = BigInt(Math.abs(n));
  const oku = v / 100_000_000n;
  v %= 100_000_000n;
  const man = v / 10_000n;
  const rest = v % 10_000n;
  const parts = [oku ? `${comma(oku)}億` : '', man ? `${comma(man)}万` : '', rest ? comma(rest) : ''].join('');
  return `${neg ? '−' : ''}${parts}円`;
}

/** 数として表示用の文字列（入力欄の整形）。読めなければそのまま */
export function formatInputNumber(raw: string): string {
  const t = normalizeInput(raw);
  const m = /^(-?)(\d+)(\.\d*)?$/.exec(t);
  if (!m) return raw;
  return `${m[1]}${BigInt(m[2]).toLocaleString('en-US')}${m[3] ?? ''}`;
}

/** 正の整数を weights の比で配分（最大剰余法。合計は total と一致） */
export function allocate(total: number, weights: number[]): number[] {
  const W = weights.reduce((a, b) => a + b, 0);
  if (W <= 0) return weights.map(() => 0);
  // total*w が大きくても誤差が出ないよう BigInt で
  const base = weights.map((w) => Number((BigInt(total) * BigInt(w)) / BigInt(W)));
  const rem = weights.map((w, i) => ({ i, r: (BigInt(total) * BigInt(w)) % BigInt(W) }));
  let left = total - base.reduce((a, b) => a + b, 0);
  rem.sort((a, b) => (a.r === b.r ? a.i - b.i : a.r > b.r ? -1 : 1));
  for (const x of rem) {
    if (left <= 0) break;
    base[x.i]++;
    left--;
  }
  return base;
}
