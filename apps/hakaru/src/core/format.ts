/**
 * 入力の読み取り（全角・カンマ・電卓の式）と、画面に出す数値の書式（表示桁は選べる）。
 */
import { type Q, add, div, isZero, magnitude, mul, neg, parseDecimal, q, sub, terminatingDigits, toDecimalString } from './rational.ts';

/** 表示桁: 自動 / 小数点以下 n 桁（p2 など）/ 有効数字 n 桁（s6 など） */
export type Digits = 'auto' | `p${number}` | `s${number}`;
export const DIGITS_OPTIONS: { v: Digits; label: string }[] = [
  { v: 'auto', label: '自動（割り切れれば厳密・最大 10 桁）' },
  { v: 'p0', label: '整数' },
  { v: 'p1', label: '小数第 1 位まで' },
  { v: 'p2', label: '小数第 2 位まで' },
  { v: 'p3', label: '小数第 3 位まで' },
  { v: 'p4', label: '小数第 4 位まで' },
  { v: 'p6', label: '小数第 6 位まで' },
  { v: 's3', label: '有効数字 3 桁' },
  { v: 's4', label: '有効数字 4 桁' },
  { v: 's6', label: '有効数字 6 桁' },
  { v: 's8', label: '有効数字 8 桁' },
  { v: 's12', label: '有効数字 12 桁' },
];
export const isDigits = (v: unknown): v is Digits => typeof v === 'string' && DIGITS_OPTIONS.some((o) => o.v === v);

export type FormatOpts = { digits: Digits; group: boolean };
export const DEFAULT_FORMAT: FormatOpts = { digits: 'auto', group: true };

/** 3 桁ごとのカンマ（整数部分だけ） */
export function groupDigits(s: string): string {
  const m = /^(-?)(\d+)(\.\d+)?(.*)$/.exec(s);
  if (!m) return s;
  return m[1] + m[2].replace(/\B(?=(\d{3})+(?!\d))/g, ',') + (m[3] ?? '') + m[4];
}

const trimZeros = (s: string) => (s.includes('.') ? s.replace(/0+$/, '').replace(/\.$/, '') : s);

export type Formatted = {
  /** 画面用（カンマあり・指数表記あり） */
  text: string;
  /** 入力欄・コピー用（カンマなし） */
  plain: string;
  /** 丸めずに表せた（厳密な値） */
  exact: boolean;
};

const AUTO_SIG = 10;
const AUTO_MAX_PLACES = 12;

function sci(a: Q, sig: number): { plain: string; text: string } {
  const e = magnitude(a);
  const m = e >= 0 ? div(a, q(10n ** BigInt(e))) : mul(a, q(10n ** BigInt(-e)));
  let ms = trimZeros(toDecimalString(m, sig - 1));
  let ee = e;
  // 9.9999 → 10.000 に繰り上がったとき
  if (/^-?10(\.|$)/.test(ms)) {
    ms = trimZeros(toDecimalString(div(m, q(10n)), sig - 1));
    ee += 1;
  }
  return { plain: `${ms}e${ee}`, text: `${ms} × 10^${ee}` };
}

export function formatQ(a: Q, o: FormatOpts = DEFAULT_FORMAT): Formatted {
  const g = (s: string) => (o.group ? groupDigits(s) : s);
  if (isZero(a)) return { text: '0', plain: '0', exact: true };
  const td = terminatingDigits(a);
  const mag = magnitude(a);
  if (o.digits === 'auto') {
    if (td !== null && td <= AUTO_MAX_PLACES && mag < 15 && mag >= -6) {
      const s = toDecimalString(a, td);
      return { text: g(s), plain: s, exact: true };
    }
    if (mag >= 15 || mag < -6) {
      const r = sci(a, AUTO_SIG);
      return { ...r, exact: false };
    }
    const places = Math.max(0, AUTO_SIG - 1 - mag);
    const s = trimZeros(toDecimalString(a, Math.min(places, AUTO_MAX_PLACES)));
    if (s === '0' || s === '-0') {
      const r = sci(a, AUTO_SIG);
      return { ...r, exact: false };
    }
    return { text: g(s), plain: s, exact: false };
  }
  if (o.digits.startsWith('p')) {
    const places = Number(o.digits.slice(1));
    const s = toDecimalString(a, places);
    return { text: g(s), plain: s, exact: td !== null && td <= places };
  }
  const sig = Number(o.digits.slice(1));
  if (mag >= 15 || mag < -6) {
    const r = sci(a, sig);
    return { ...r, exact: false };
  }
  const places = Math.max(0, sig - 1 - mag);
  const s = toDecimalString(a, places);
  return { text: g(s), plain: s, exact: td !== null && td <= places };
}

/** 分数の表記（1/3 など）。分母が大きすぎるときは null */
export function fractionText(a: Q, maxDen = 100000n): string | null {
  if (a.d === 1n || a.d > maxDen) return null;
  return `${a.n}/${a.d}`;
}

// ---- 入力 ----

const FW: Record<string, string> = { '．': '.', '。': '.', '，': ',', '、': ',', '＋': '+', '－': '-', '−': '-', 'ー': '-', '―': '-', '‐': '-', '×': '*', '＊': '*', '÷': '/', '／': '/', '（': '(', '）': ')', '％': '%', 'Ｅ': 'e', 'ｅ': 'e', '　': ' ' };
const FRAC: Record<string, string> = { '½': '1/2', '⅓': '1/3', '⅔': '2/3', '¼': '1/4', '¾': '3/4', '⅛': '1/8', '⅜': '3/8', '⅝': '5/8', '⅞': '7/8' };

/** 全角・記号のゆれを半角にそろえる */
export function normalizeInput(raw: string): string {
  let s = raw.replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
  s = s.replace(/[．。，、＋－−ー―‐×＊÷／（）％Ｅｅ　]/g, (c) => FW[c] ?? c);
  // 7½ → 7 1/2（帯分数の扱いに回す）
  s = s.replace(/(\d)?\s*([½⅓⅔¼¾⅛⅜⅝⅞])/g, (_, d, f) => (d ? `${d} ${FRAC[f]}` : FRAC[f]));
  return s.trim();
}

export type ReadResult = { ok: true; value: Q; isExpr: boolean } | { ok: false; reason: 'empty' | 'invalid' | 'div0' };

/**
 * 入力欄の文字列を数にする。電卓の式（+ − × ÷ ( ) %）、帯分数（7 1/8）、カンマ区切り、指数表記に対応。
 * 計算はすべて分数のまま行う（0.1 + 0.2 もぴったり 0.3）。
 */
export function readInput(raw: string): ReadResult {
  let s = normalizeInput(raw);
  if (!s) return { ok: false, reason: 'empty' };
  // 帯分数 7 1/8 → (7+1/8)
  s = s.replace(/^(-?)(\d+)\s+(\d+)\s*\/\s*(\d+)$/, (_, sg, w, a, b) => `${sg}(${w}+${a}/${b})`);
  // 数字の間のカンマは桁区切りとして消す。それ以外のカンマは不正
  s = s.replace(/(\d),(?=\d)/g, '$1');
  s = s.replace(/\s+/g, '');
  if (/,/.test(s)) return { ok: false, reason: 'invalid' };
  const direct = parseDecimal(s);
  if (direct) return { ok: true, value: direct, isExpr: false };
  try {
    const p = new Parser(s);
    const v = p.expr();
    if (!p.done()) return { ok: false, reason: 'invalid' };
    return { ok: true, value: v, isExpr: true };
  } catch (e) {
    return { ok: false, reason: e instanceof RangeError ? 'div0' : 'invalid' };
  }
}

class Parser {
  i = 0;
  depth = 0;
  constructor(private s: string) {}
  done() {
    return this.i >= this.s.length;
  }
  peek() {
    return this.s[this.i];
  }
  expr(): Q {
    let v = this.term();
    while (this.peek() === '+' || this.peek() === '-') {
      const op = this.s[this.i++];
      const r = this.term();
      v = op === '+' ? add(v, r) : sub(v, r);
    }
    return v;
  }
  term(): Q {
    let v = this.unary();
    while (this.peek() === '*' || this.peek() === '/') {
      const op = this.s[this.i++];
      const r = this.unary();
      v = op === '*' ? mul(v, r) : div(v, r);
    }
    return v;
  }
  unary(): Q {
    if (this.peek() === '-') {
      this.i++;
      return neg(this.unary());
    }
    if (this.peek() === '+') {
      this.i++;
      return this.unary();
    }
    return this.postfix();
  }
  postfix(): Q {
    let v = this.atom();
    while (this.peek() === '%') {
      this.i++;
      v = div(v, q(100n));
    }
    return v;
  }
  atom(): Q {
    if (this.peek() === '(') {
      if (++this.depth > 50) throw new Error('too deep');
      this.i++;
      const v = this.expr();
      if (this.peek() !== ')') throw new Error('paren');
      this.i++;
      this.depth--;
      return v;
    }
    const m = /^(\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i.exec(this.s.slice(this.i));
    if (!m) throw new Error('number');
    this.i += m[0].length;
    const v = parseDecimal(m[0]);
    if (!v) throw new Error('number');
    return v;
  }
}
