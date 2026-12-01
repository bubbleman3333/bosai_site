/**
 * ひらがな⇔カタカナ。結合用の濁点（U+3099・U+309A）はそのまま残すので、か゛のような書き方も崩れない。
 * カタカナにしかない文字（ヷ・ヸ・ヹ・ヺ・ヵ・ヶ の一部）は、ひらがなに無ければそのまま残す。
 */
import { toZenkaku } from './width.ts';

export function hiraToKata(text: string): string {
  let out = '';
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    if ((c >= 0x3041 && c <= 0x3096) || c === 0x309d || c === 0x309e) out += String.fromCharCode(c + 0x60);
    else out += ch;
  }
  return out;
}

export function kataToHira(text: string, opts: { halfKana?: boolean } = {}): string {
  const src = opts.halfKana === false ? text : toZenkaku(text, { alnum: false, symbol: false, kana: true, space: false });
  let out = '';
  for (const ch of src) {
    const c = ch.codePointAt(0)!;
    if ((c >= 0x30a1 && c <= 0x30f6) || c === 0x30fd || c === 0x30fe) out += String.fromCharCode(c - 0x60);
    else out += ch;
  }
  return out;
}

/** ひらがなとカタカナを入れかえる */
export function swapKana(text: string): string {
  let out = '';
  for (const ch of text) {
    const c = ch.codePointAt(0)!;
    if ((c >= 0x3041 && c <= 0x3096) || c === 0x309d || c === 0x309e) out += String.fromCharCode(c + 0x60);
    else if ((c >= 0x30a1 && c <= 0x30f6) || c === 0x30fd || c === 0x30fe) out += String.fromCharCode(c - 0x60);
    else out += ch;
  }
  return out;
}
