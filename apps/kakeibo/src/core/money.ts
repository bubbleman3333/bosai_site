/** 金額の表示と、電卓の式の計算 */

export const yen = (n: number) => `${n < 0 ? '−' : ''}${Math.abs(Math.round(n)).toLocaleString('ja-JP')}円`;
export const num = (n: number) => Math.round(n).toLocaleString('ja-JP');

/** 全角数字・記号を半角に */
export const nfkc = (s: string) => s.normalize('NFKC');

export function toHalf(s: string): string {
  return nfkc(s)
    .replace(/[＋]/g, '+')
    .replace(/[－−ー]/g, '-')
    .replace(/[×＊*xX]/g, '×')
    .replace(/[÷／/]/g, '÷')
    .replace(/[（]/g, '(')
    .replace(/[）]/g, ')')
    .replace(/[，,、円¥￥\s]/g, '');
}

/** 金額の文字列（1,200 円・１２００・¥1,200）を数に。読めなければ null */
export function parseYen(s: string): number | null {
  const t = toHalf(String(s ?? '')).replace(/^\+/, '');
  if (!/^-?\d+(\.\d+)?$/.test(t)) return null;
  const v = Math.round(Number(t));
  return Number.isFinite(v) ? v : null;
}

/**
 * 電卓の式（+ − × ÷ と括弧）を計算する。eval は使わない。
 * 結果は円に丸める。0 以下・読めない式・1 億円以上は null。
 */
export function evalExpr(input: string): number | null {
  const s = toHalf(input);
  if (!s || s.length > 80) return null;
  let i = 0;
  const peek = () => s[i];
  function factor(): number {
    const c = peek();
    if (c === '-') {
      i++;
      return -factor();
    }
    if (c === '(') {
      i++;
      const v = expr();
      if (peek() !== ')') throw new Error('paren');
      i++;
      return v;
    }
    const m = /^\d+(\.\d+)?/.exec(s.slice(i));
    if (!m) throw new Error('num');
    i += m[0].length;
    return Number(m[0]);
  }
  function term(): number {
    let v = factor();
    while (peek() === '×' || peek() === '÷') {
      const op = s[i++];
      const r = factor();
      if (op === '÷' && r === 0) throw new Error('div0');
      v = op === '×' ? v * r : v / r;
    }
    return v;
  }
  function expr(): number {
    let v = term();
    while (peek() === '+' || peek() === '-') {
      const op = s[i++];
      const r = term();
      v = op === '+' ? v + r : v - r;
    }
    return v;
  }
  try {
    const v = expr();
    if (i !== s.length) return null;
    const r = Math.round(v);
    if (!Number.isFinite(r) || r <= 0 || r >= 100_000_000) return null;
    return r;
  } catch {
    return null;
  }
}

/** 式に演算子が入っているか（「=」を出すかどうか） */
export const hasOp = (s: string) => /[+\-×÷]/.test(s.replace(/^-/, ''));

/** 電卓のキーを押したときの新しい式 */
export function pressKey(cur: string, key: string): string {
  const ops = ['+', '-', '×', '÷'];
  if (key === 'C') return '';
  if (key === '⌫') return cur.slice(0, -1);
  if (key === '=') {
    const v = evalExpr(cur);
    return v === null ? cur : String(v);
  }
  if (ops.includes(key)) {
    if (!cur) return '';
    if (ops.includes(cur.slice(-1))) return cur.slice(0, -1) + key;
    return cur + key;
  }
  // 数字・00
  const last = cur.split(/[+\-×÷]/).pop() ?? '';
  if (last === '0' && key !== '00') return cur.slice(0, -1) + key;
  if (last === '' && key === '00') return cur + '0';
  if (last === '0' && key === '00') return cur;
  if (last.length >= 9) return cur;
  return cur + key;
}

/** 割合（0〜1 → 45%） */
export const pct = (r: number) => `${Math.round(r * 100)}%`;

/** 1,000 円単位に切り上げ */
export const ceil1000 = (n: number) => Math.ceil(n / 1000) * 1000;
