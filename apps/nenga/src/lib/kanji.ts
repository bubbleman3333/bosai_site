/**
 * 漢数字の変換（宛名の縦書き・喪中はがきの年齢・年号の表記）。DOM に触れない純粋な関数だけ。
 */
const D = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

/** 一字ずつの漢数字（101 → 一〇一、2027 → 二〇二七） */
export function toKanjiDigits(s: string | number): string {
  return String(s).replace(/[0-9]/g, (c) => D[Number(c)]);
}

/** 位取りの漢数字（12 → 十二、92 → 九十二、105 → 百五、2027 → 二千二十七）。0〜9999 */
export function toKanjiNumber(n: number): string {
  if (!Number.isInteger(n) || n < 0 || n > 9999) throw new RangeError(`0〜9999 の整数だけ: ${n}`);
  if (n === 0) return '〇';
  const units: [number, string][] = [
    [1000, '千'],
    [100, '百'],
    [10, '十'],
  ];
  let out = '';
  let r = n;
  for (const [v, u] of units) {
    const q = Math.floor(r / v);
    if (q > 0) out += (q === 1 ? '' : D[q]) + u;
    r %= v;
  }
  if (r > 0) out += D[r];
  return out;
}

/** 全角英数字・記号を半角に */
export function toHalfWidth(s: string): string {
  return s.replace(/[！-～]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0)).replace(/　/g, ' ');
}

/** 半角英字を全角に（縦書きで横倒しにならないように） */
export function latinToFull(s: string): string {
  return s.replace(/[A-Za-z]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0xfee0));
}

export type NumStyle = 'digits' | 'positional';
export type HyphenStyle = 'bar' | 'no' | 'chome';

/**
 * 住所を縦書き用に変換する。
 * - 数字 → 漢数字（digits: 一二 / positional: 十二）
 * - 区切りのハイフン → 「ー」「の」、または 3 つ組なら「◯丁目◯番◯号」
 * - 10F・10階 → 十階、英字 → 全角
 */
export function addressToVertical(raw: string, o: { num?: NumStyle; hyphen?: HyphenStyle } = {}): string {
  const num = o.num ?? 'digits';
  const hyphen = o.hyphen ?? 'bar';
  const k = (d: string) => (num === 'positional' && d.length <= 4 ? toKanjiNumber(Number(d)) : toKanjiDigits(d));
  let s = toHalfWidth(raw).trim().replace(/\s+/g, ' ');
  // ハイフンのゆれ（‐ − ― ー ｰ）を - にそろえる（数字にはさまれたものだけ）
  s = s.replace(/(\d)\s*[‐－−―ーｰ\-]\s*(?=\d)/g, '$1-');
  s = s.replace(/(\d+)\s*[Ff](?![A-Za-z])/g, '$1階');
  if (hyphen === 'chome') {
    s = s.replace(/(^|[^\d-])(\d+)-(\d+)-(\d+)(?![\d-])/g, (_m, pre, a, b, c) => `${pre}${a}丁目${b}番${c}号`);
  }
  s = s.replace(/(\d)-(?=\d)/g, hyphen === 'no' ? '$1の' : '$1ー');
  s = s.replace(/\d+/g, k);
  return latinToFull(s).replace(/ /g, '　');
}

/** 郵便番号を 7 桁の数字にそろえる（読めなければ null） */
export function normalizeZip(raw: string): string | null {
  const d = toHalfWidth(raw).replace(/[^0-9]/g, '');
  return d.length === 7 ? d : null;
}
