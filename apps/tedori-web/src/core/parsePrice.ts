import { MAX_PRICE } from './config.ts';

/** 全角の数字・記号を半角に寄せる */
export function normalizeDigits(text: string): string {
  return text
    .replace(/[０-９]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0))
    .replace(/[，、]/g, ',')
    .replace(/[．]/g, '.')
    .replace(/[　]/g, ' ');
}

/**
 * 選択文字列から金額（円・整数）を抜き出す。最初に現れる数値を採用する。
 * - "¥12,800" → 12800、"１，５００円（税込）" → 1500、"3.5万円" → 35000
 * - "1万2千円" のような複合表記は誤読を避けて null（仕様）
 * - 数値なし・0 以下・上限超えは null
 */
export function parsePrice(text: string | null | undefined): number | null {
  if (!text) return null;
  const s = normalizeDigits(text)
    // 3 桁区切りのカンマだけを取り除く
    .replace(/(\d)[,](?=\d{3}(?!\d))/g, '$1');
  const m = s.match(/(\d+(?:\.\d+)?)\s*(万)?/);
  if (!m) return null;
  const num = Number(m[1]);
  let value: number;
  if (m[2]) {
    // "1万2千" のような続きがある複合表記は対象外
    const rest = s.slice((m.index ?? 0) + m[0].length);
    if (/^\s*\d/.test(rest)) return null;
    value = Math.round(num * 10000);
  } else {
    value = Math.round(num);
  }
  if (!Number.isFinite(value) || value <= 0 || value > MAX_PRICE) return null;
  return value;
}

/** 入力欄の文字列 → 金額。空なら fallback、不正なら NaN */
export function parseAmountInput(text: string, fallback: number): number {
  const s = normalizeDigits(text).replace(/[,\s¥￥円]/g, '');
  if (s === '') return fallback;
  if (!/^-?\d+$/.test(s)) return Number.NaN;
  return Number(s);
}
