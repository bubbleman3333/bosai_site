/** 通貨と金額の表示・変換 */

export type CurrencyInfo = { code: string; label: string; symbol: string; suffix?: string; decimals: number };

/** よく使う通貨。ここにない 3 文字コードは小数 2 桁として扱う */
export const CURRENCIES: CurrencyInfo[] = [
  { code: 'JPY', label: '日本円', symbol: '', suffix: '円', decimals: 0 },
  { code: 'USD', label: '米ドル', symbol: '$', decimals: 2 },
  { code: 'EUR', label: 'ユーロ', symbol: '€', decimals: 2 },
  { code: 'KRW', label: '韓国ウォン', symbol: '₩', decimals: 0 },
  { code: 'TWD', label: '台湾ドル', symbol: 'NT$', decimals: 0 },
  { code: 'CNY', label: '人民元', symbol: '元', decimals: 2 },
  { code: 'HKD', label: '香港ドル', symbol: 'HK$', decimals: 2 },
  { code: 'THB', label: 'タイバーツ', symbol: '฿', decimals: 2 },
  { code: 'VND', label: 'ベトナムドン', symbol: '₫', decimals: 0 },
  { code: 'SGD', label: 'シンガポールドル', symbol: 'S$', decimals: 2 },
  { code: 'PHP', label: 'フィリピンペソ', symbol: '₱', decimals: 2 },
  { code: 'IDR', label: 'インドネシアルピア', symbol: 'Rp', decimals: 0 },
  { code: 'MYR', label: 'マレーシアリンギット', symbol: 'RM', decimals: 2 },
  { code: 'GBP', label: '英ポンド', symbol: '£', decimals: 2 },
  { code: 'AUD', label: '豪ドル', symbol: 'A$', decimals: 2 },
  { code: 'CAD', label: 'カナダドル', symbol: 'C$', decimals: 2 },
  { code: 'CHF', label: 'スイスフラン', symbol: 'CHF ', decimals: 2 },
];

export function currencyInfo(code: string): CurrencyInfo {
  return CURRENCIES.find((c) => c.code === code) ?? { code, label: code, symbol: `${code} `, decimals: 2 };
}

export function decimalsOf(code: string): number {
  return currencyInfo(code).decimals;
}

/** 浮動小数の誤差（0.1+0.2 など）を吸収して四捨五入 */
export function roundHalfUp(x: number): number {
  const r = Math.round(Math.abs(x) * 1e6) / 1e6;
  return Math.sign(x) * Math.floor(r + 0.5);
}

/**
 * 入力文字列（"1,234.5" や全角数字）を最小単位の整数にする。不正なら null。
 * 小数の桁が通貨より多いときは null（例: 円で 10.5）
 */
export function parseAmount(input: string, code: string): number | null {
  const s = input
    .replace(/[０-９．，－]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[,\s円]/g, '')
    .trim();
  if (!/^\d+(\.\d+)?$/.test(s)) return null;
  const d = decimalsOf(code);
  const [, frac = ''] = s.split('.');
  if (frac.length > d) return null;
  const v = roundHalfUp(Number(s) * 10 ** d);
  return Number.isSafeInteger(v) ? v : null;
}

/** 最小単位の整数 → 入力欄に戻す文字列（"1234.50"） */
export function toInputString(minor: number, code: string): string {
  const d = decimalsOf(code);
  return d === 0 ? String(minor) : (minor / 10 ** d).toFixed(d);
}

/** 最小単位の整数 → 表示用（"1,234円" "$12.50"） */
export function formatMoney(minor: number, code: string): string {
  const info = currencyInfo(code);
  const neg = minor < 0;
  const abs = Math.abs(minor) / 10 ** info.decimals;
  const num = abs.toLocaleString('ja-JP', { minimumFractionDigits: info.decimals, maximumFractionDigits: info.decimals });
  return `${neg ? '-' : ''}${info.symbol}${num}${info.suffix ?? ''}`;
}

/**
 * 立替の通貨の金額（最小単位）を基準通貨の最小単位へ換算する。
 * rate は「その通貨 1 単位 = 基準通貨で何単位」。同じ通貨ならそのまま。
 */
export function convertMinor(minor: number, from: string, base: string, rate: number): number {
  if (from === base) return minor;
  const major = minor / 10 ** decimalsOf(from);
  return roundHalfUp(major * rate * 10 ** decimalsOf(base));
}

/**
 * 電卓入力（"1200+800" "3000×2÷3" "(500+700)*1.1"）を計算する。eval は使わない。
 * 数字・小数点・カンマ・全角数字・+ − × ÷ * / ( ) だけを受け付け、それ以外は null
 */
export function evalExpression(input: string): number | null {
  const s = input
    .replace(/[０-９．（）＋－＊／]/g, (ch) => String.fromCharCode(ch.charCodeAt(0) - 0xfee0))
    .replace(/[×xX]/g, '*')
    .replace(/[÷]/g, '/')
    .replace(/[−ー]/g, '-')
    .replace(/[,\s円]/g, '');
  if (!s || !/^[\d.+\-*/()]+$/.test(s)) return null;
  let i = 0;
  const peek = () => s[i];
  const num = (): number | null => {
    if (peek() === '(') {
      i++;
      const v = expr();
      if (peek() !== ')') return null;
      i++;
      return v;
    }
    if (peek() === '-') {
      i++;
      const v = num();
      return v === null ? null : -v;
    }
    const m = /^\d+(\.\d+)?/.exec(s.slice(i));
    if (!m) return null;
    i += m[0].length;
    return Number(m[0]);
  };
  const term = (): number | null => {
    let v = num();
    while (v !== null && (peek() === '*' || peek() === '/')) {
      const op = s[i++];
      const r = num();
      if (r === null) return null;
      if (op === '/' && r === 0) return null;
      v = op === '*' ? v * r : v / r;
    }
    return v;
  };
  const expr = (): number | null => {
    let v = term();
    while (v !== null && (peek() === '+' || peek() === '-')) {
      const op = s[i++];
      const r = term();
      if (r === null) return null;
      v = op === '+' ? v + r : v - r;
    }
    return v;
  };
  const v = expr();
  return v !== null && i === s.length && Number.isFinite(v) ? v : null;
}

/** 計算式を含むか（"=" の結果表示に使う） */
export function isExpression(input: string): boolean {
  return /\d\s*[+\-*/×÷＋－＊／]\s*[\d(（]/.test(input);
}

/** 金額の入力（電卓式も可）→ 最小単位の整数。式の結果は通貨の桁で四捨五入。0 以下や不正は null */
export function parseAmountInput(input: string, code: string): number | null {
  if (!isExpression(input)) return parseAmount(input, code);
  const v = evalExpression(input);
  if (v === null || v <= 0) return null;
  const minor = roundHalfUp(v * 10 ** decimalsOf(code));
  return Number.isSafeInteger(minor) && minor > 0 ? minor : null;
}
