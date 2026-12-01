/**
 * 縦書きのための文字の変換。数字は漢数字にするか、縦中横（2 桁までを横に並べて 1 文字分に）にする。
 * 英字は全角にして立てる。ハイフンは縦書きで縦になる「ー」にする。
 */

export type NumMode = 'kanji' | 'tcy' | 'zenkaku';
export type KanjiStyle = 'digit' | 'ten';
export type Seg = { t: string; tcy: boolean };

const KANJI_DIGITS = ['〇', '一', '二', '三', '四', '五', '六', '七', '八', '九'];

/** 数字を漢数字に。digit: 1 文字ずつ（105 → 一〇五）、ten: 位取り（105 → 百五、12 → 十二） */
export function toKanjiNumber(num: string, style: KanjiStyle = 'digit'): string {
  const d = num.replace(/^0+(?=\d)/, '');
  if (style === 'digit' || d.length > 4) return num.split('').map((c) => KANJI_DIGITS[+c]).join('');
  const n = Number(d);
  if (n === 0) return '〇';
  const units = ['', '十', '百', '千'];
  let out = '';
  const s = String(n);
  for (let i = 0; i < s.length; i++) {
    const v = +s[i];
    const u = units[s.length - 1 - i];
    if (v === 0) continue;
    out += (v === 1 && u ? '' : KANJI_DIGITS[v]) + u;
  }
  return out;
}

const toFull = (s: string) => s.replace(/[!-~]/g, (c) => String.fromCharCode(c.charCodeAt(0) + 0xfee0));
const half = (s: string) => s.replace(/[０-９Ａ-Ｚａ-ｚ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0xfee0));
const DASH = /[-‐－―−‑–—]/;

/** 住所の「1-2-3」を「1丁目2番3号」に（末尾の 3 つ組だけ。2 つ組は番地か号か決められないので変えない） */
export function toChome(addr: string): string {
  return half(addr).replace(/(\d+)\s*[-‐－―−‑–—ー]\s*(\d+)\s*[-‐－―−‑–—ー]\s*(\d+)(?![\d-])/, '$1丁目$2番$3号');
}

/** 縦書き用に分ける。tcy: true の部分は縦中横で 1 文字分に並べる */
export function verticalSegments(text: string, mode: NumMode = 'kanji', style: KanjiStyle = 'digit'): Seg[] {
  const src = half(text);
  const out: Seg[] = [];
  const push = (t: string, tcy = false) => {
    if (!t) return;
    const last = out[out.length - 1];
    if (!tcy && last && !last.tcy) last.t += t;
    else out.push({ t, tcy });
  };
  const re = /(\d+)|([-‐－―−‑–—])|([A-Za-z]+)|([^\dA-Za-z\-‐－―−‑–—]+)/g;
  let m: RegExpExecArray | null;
  while ((m = re.exec(src))) {
    if (m[1]) {
      const n = m[1];
      if (mode === 'kanji') push(toKanjiNumber(n, style));
      else if (mode === 'tcy' && n.length <= 2) push(n, n.length === 2);
      else push(toFull(n));
    } else if (m[2]) push('ー');
    else if (m[3]) push(toFull(m[3]));
    else push(m[4].replace(/ /g, '　').replace(DASH, 'ー'));
  }
  return out;
}

/** 縦書きにしたときの長さ（文字数。縦中横は 1 文字） */
export const segLength = (segs: Seg[]) => segs.reduce((n, s) => n + (s.tcy ? 1 : [...s.t].length), 0);
